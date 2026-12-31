import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import {
  StorageService,
  StoredFileBuffer,
  UploadedFileResult,
  UploadFileInput,
} from '../../domain/storage.port';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

@Injectable()
export class LocalDiskStorage implements StorageService {
  private readonly baseDir: string;

  constructor() {
    this.baseDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
  }

  async upload(file: UploadFileInput): Promise<UploadedFileResult> {
    const ext = MIME_TO_EXT[file.mimeType] || '.bin';
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const safeFolder = file.folder
      .replace(/[^a-zA-Z0-9/_-]/g, '')
      .replace(/\.{2,}/g, '');
    const targetDir = this.assertInsideBaseDir(path.resolve(this.baseDir, safeFolder));

    await fs.mkdir(targetDir, { recursive: true });
    const fullPath = this.assertInsideBaseDir(path.resolve(targetDir, filename));
    await fs.writeFile(fullPath, file.buffer);

    const key = safeFolder ? `${safeFolder}/${filename}` : filename;
    return {
      key,
      url: `/uploads/${key}`,
    };
  }

  async readBuffer(key: string): Promise<StoredFileBuffer> {
    const fullPath = this.assertInsideBaseDir(path.resolve(this.baseDir, key));
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    return {
      buffer,
      mimeType: EXT_TO_MIME[ext] || 'image/jpeg',
    };
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.assertInsideBaseDir(path.resolve(this.baseDir, key));
    await fs.rm(fullPath, { force: true });
  }

  private assertInsideBaseDir(targetPath: string): string {
    const resolvedBase = path.resolve(this.baseDir);
    const resolvedTarget = path.resolve(targetPath);
    if (
      resolvedTarget !== resolvedBase &&
      !resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)
    ) {
      throw new Error('Invalid storage path outside upload directory');
    }
    return resolvedTarget;
  }
}
