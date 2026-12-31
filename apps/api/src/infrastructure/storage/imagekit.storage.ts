import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as path from 'path';
import {
  StorageService,
  StoredFileBuffer,
  UploadedFileResult,
  UploadFileInput,
} from '../../domain/storage.port';

const IMAGEKIT_UPLOAD_ENDPOINT = 'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_API_BASE = 'https://api.imagekit.io/v1/files';
const REQUEST_TIMEOUT_MS = 25_000;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

interface ImageKitUploadResponse {
  fileId: string;
  name: string;
  url: string;
  filePath: string;
}

interface ImageKitFileDetail {
  fileId: string;
  name: string;
  url: string;
  filePath?: string;
}

@Injectable()
export class ImageKitStorage implements StorageService {
  private readonly logger = new Logger(ImageKitStorage.name);
  private readonly privateKey: string;
  private readonly publicKey: string;
  private readonly urlEndpoint: string;
  private readonly baseFolder: string;

  constructor() {
    this.privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || '').trim();
    this.publicKey = (process.env.IMAGEKIT_PUBLIC_KEY || '').trim();
    this.urlEndpoint = (process.env.IMAGEKIT_URL_ENDPOINT || '')
      .trim()
      .replace(/\/$/, '');
    this.baseFolder = this.normalizeFolder(
      process.env.IMAGEKIT_BASE_FOLDER || '/livestream-contest',
    );
  }

  private getAuthHeader(): string {
    if (!this.privateKey) {
      throw new Error(
        'IMAGEKIT_PRIVATE_KEY chưa được cấu hình cho STORAGE_DRIVER=imagekit',
      );
    }
    const token = Buffer.from(`${this.privateKey}:`, 'utf8').toString('base64');
    return `Basic ${token}`;
  }

  private normalizeFolder(folder: string): string {
    const cleaned = folder
      .replace(/[^a-zA-Z0-9/_-]/g, '')
      .replace(/\.{2,}/g, '')
      .replace(/\/+/g, '/')
      .replace(/^\/|\/$/g, '');
    return cleaned ? `/${cleaned}` : '/';
  }

  private isAllowedImageKitUrl(rawUrl: string): boolean {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:') return false;
      const host = parsed.hostname.toLowerCase();
      if (host === 'ik.imagekit.io' || host.endsWith('.imagekit.io')) {
        return true;
      }
      if (this.urlEndpoint) {
        const configuredHost = new URL(this.urlEndpoint).hostname.toLowerCase();
        return host === configuredHost;
      }
      return false;
    } catch {
      return false;
    }
  }

  async upload(file: UploadFileInput): Promise<UploadedFileResult> {
    const startedAt = Date.now();
    const ext =
      MIME_TO_EXT[file.mimeType] || path.extname(file.originalName) || '.jpg';
    const fileName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const subFolder = this.normalizeFolder(file.folder);
    const fullFolder =
      subFolder === '/'
        ? this.baseFolder
        : this.normalizeFolder(`${this.baseFolder}${subFolder}`);

    const form = new FormData();
    const base64DataUri = `data:${file.mimeType};base64,${file.buffer.toString('base64')}`;
    form.append('file', base64DataUri);
    form.append('fileName', fileName);
    form.append('folder', fullFolder);
    form.append('useUniqueFileName', 'false');

    const res = await fetch(IMAGEKIT_UPLOAD_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: this.getAuthHeader(),
      },
      body: form,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(
        `ImageKit upload thất bại (${res.status}): ${text.slice(0, 220)}`,
      );
    }

    const data = JSON.parse(text) as ImageKitUploadResponse;
    if (!data.fileId || !data.url) {
      throw new Error('ImageKit không trả về fileId hoặc url hợp lệ.');
    }

    this.logger.log(
      `[Task:ImageKit] Uploaded ${fullFolder}/${fileName} (${Math.round(file.buffer.length / 1024)}KB, ${Date.now() - startedAt}ms)`,
    );

    return {
      key: data.fileId,
      url: data.url,
    };
  }

  async readBuffer(keyOrUrl: string): Promise<StoredFileBuffer> {
    let targetUrl: string;

    if (keyOrUrl.startsWith('https://') || keyOrUrl.startsWith('http://')) {
      if (!this.isAllowedImageKitUrl(keyOrUrl)) {
        throw new Error('URL ảnh không thuộc tên miền ImageKit hợp lệ.');
      }
      targetUrl = keyOrUrl;
    } else if (!keyOrUrl.includes('/')) {
      const detail = await this.getFileDetailsById(keyOrUrl);
      if (!detail?.url) {
        throw new Error(`Không tìm thấy file ImageKit với fileId=${keyOrUrl}`);
      }
      targetUrl = detail.url;
    } else if (this.urlEndpoint) {
      targetUrl = `${this.urlEndpoint}/${keyOrUrl.replace(/^\/+/, '')}`;
    } else {
      const found = await this.findFileByName(path.basename(keyOrUrl));
      if (!found?.url) {
        throw new Error(`Không tìm thấy file ImageKit cho key=${keyOrUrl}`);
      }
      targetUrl = found.url;
    }

    // Request original untransformed bytes from ImageKit CDN so AI Vision & health probes get exact pixels
    const fetchUrl = targetUrl.includes('?')
      ? `${targetUrl}&tr=orig-true`
      : `${targetUrl}?tr=orig-true`;

    const res = await fetch(fetchUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`Không thể tải ảnh từ ImageKit (${res.status})`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const contentType =
      res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg';

    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: contentType,
    };
  }

  async delete(keyOrUrl: string): Promise<void> {
    let fileId: string | null = null;

    if (keyOrUrl.startsWith('https://') || keyOrUrl.startsWith('http://')) {
      if (!this.isAllowedImageKitUrl(keyOrUrl)) {
        return;
      }
      const parsed = new URL(keyOrUrl);
      const fileName = path.basename(parsed.pathname);
      if (fileName) {
        const found = await this.findFileByName(fileName);
        fileId = found?.fileId ?? null;
      }
    } else if (!keyOrUrl.includes('/')) {
      fileId = keyOrUrl;
    } else {
      const found = await this.findFileByName(path.basename(keyOrUrl));
      fileId = found?.fileId ?? null;
    }

    if (!fileId) {
      this.logger.warn(
        `ImageKit delete skipped: không tìm thấy fileId cho "${keyOrUrl}"`,
      );
      return;
    }

    const res = await fetch(
      `${IMAGEKIT_API_BASE}/${encodeURIComponent(fileId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: this.getAuthHeader(),
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );

    if (!res.ok && res.status !== 404) {
      const errText = await res.text();
      throw new Error(
        `ImageKit xóa file thất bại (${res.status}): ${errText.slice(0, 180)}`,
      );
    }
  }

  private async getFileDetailsById(
    fileId: string,
  ): Promise<ImageKitFileDetail | null> {
    const res = await fetch(
      `${IMAGEKIT_API_BASE}/${encodeURIComponent(fileId)}/details`,
      {
        method: 'GET',
        headers: {
          Authorization: this.getAuthHeader(),
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`ImageKit getFileDetails thất bại (${res.status})`);
    }
    return (await res.json()) as ImageKitFileDetail;
  }

  private async findFileByName(
    fileName: string,
  ): Promise<ImageKitFileDetail | null> {
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeName) return null;
    const searchQuery = encodeURIComponent(`name="${safeName}"`);
    const res = await fetch(
      `${IMAGEKIT_API_BASE}?searchQuery=${searchQuery}&limit=1`,
      {
        method: 'GET',
        headers: {
          Authorization: this.getAuthHeader(),
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    if (!res.ok) return null;
    const list = (await res.json()) as ImageKitFileDetail[];
    return Array.isArray(list) && list.length > 0 ? list[0] : null;
  }
}
