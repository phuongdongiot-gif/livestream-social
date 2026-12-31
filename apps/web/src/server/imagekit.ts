import * as crypto from 'crypto';
import { MAX_UPLOAD_FILE_SIZE_BYTES } from 'shared';
import { ServerHttpError } from './auth';

const IMAGEKIT_UPLOAD_ENDPOINT =
  'https://upload.imagekit.io/api/v1/files/upload';
const IMAGEKIT_API_BASE = 'https://api.imagekit.io/v1/files';
const REQUEST_TIMEOUT_MS = 25_000;

export function isImageKitConfigured(): boolean {
  return Boolean(process.env.IMAGEKIT_PRIVATE_KEY?.trim());
}

function getAuthHeader(): string {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY?.trim();
  if (!privateKey) {
    throw new ServerHttpError(
      500,
      'IMAGEKIT_PRIVATE_KEY chưa được cấu hình trên Vercel Environment Variables.',
    );
  }
  return `Basic ${Buffer.from(`${privateKey}:`, 'utf8').toString('base64')}`;
}

function normalizeFolder(folder: string): string {
  const cleaned = folder
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/\.{2,}/g, '')
    .replace(/\/+/g, '/')
    .replace(/^\/|\/$/g, '');
  return cleaned ? `/${cleaned}` : '/';
}

/**
 * Inspects raw magic bytes (JPEG, PNG, WebP) so spoofed HTML/script files are rejected.
 */
export function detectImageMimeFromBytes(buffer: Buffer): {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  ext: string;
} {
  if (!buffer || buffer.length < 12) {
    throw new ServerHttpError(400, 'File ảnh không hợp lệ hoặc bị hỏng.');
  }
  if (buffer.length > MAX_UPLOAD_FILE_SIZE_BYTES) {
    throw new ServerHttpError(
      400,
      'Ảnh vượt quá giới hạn tối đa 5MB. Vui lòng chọn ảnh nhẹ hơn.',
    );
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mimeType: 'image/png', ext: '.png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: '.webp' };
  }

  throw new ServerHttpError(
    400,
    'Chỉ chấp nhận ảnh minh chứng định dạng JPG, PNG hoặc WebP hợp lệ.',
  );
}

export async function uploadImageToImageKit(params: {
  buffer: Buffer;
  folder: string;
}): Promise<{ fileId: string; url: string }> {
  const { mimeType, ext } = detectImageMimeFromBytes(params.buffer);
  const baseFolder = normalizeFolder(
    process.env.IMAGEKIT_BASE_FOLDER || '/livestream-contest',
  );
  const subFolder = normalizeFolder(params.folder);
  const fullFolder =
    subFolder === '/'
      ? baseFolder
      : normalizeFolder(`${baseFolder}${subFolder}`);

  const fileName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const form = new FormData();
  form.append(
    'file',
    `data:${mimeType};base64,${params.buffer.toString('base64')}`,
  );
  form.append('fileName', fileName);
  form.append('folder', fullFolder);
  form.append('useUniqueFileName', 'false');

  const res = await fetch(IMAGEKIT_UPLOAD_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: getAuthHeader() },
    body: form,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new ServerHttpError(
      502,
      `Lỗi tải ảnh lên ImageKit (${res.status}): ${text.slice(0, 180)}`,
    );
  }

  const parsed = JSON.parse(text) as { fileId?: string; url?: string };
  if (!parsed.fileId || !parsed.url) {
    throw new ServerHttpError(502, 'ImageKit không trả về đường dẫn ảnh.');
  }

  return { fileId: parsed.fileId, url: parsed.url };
}

export async function deleteImageKitByUrl(url: string): Promise<void> {
  if (!url.startsWith('https://ik.imagekit.io/') || !isImageKitConfigured()) {
    return;
  }
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const rawName = segments[segments.length - 1] || '';
    const safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeName) return;

    const searchQuery = encodeURIComponent(`name="${safeName}"`);
    const listRes = await fetch(
      `${IMAGEKIT_API_BASE}?searchQuery=${searchQuery}&limit=1`,
      {
        headers: { Authorization: getAuthHeader() },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!listRes.ok) return;
    const files = (await listRes.json()) as Array<{ fileId?: string }>;
    const fileId = files?.[0]?.fileId;
    if (!fileId) return;

    await fetch(`${IMAGEKIT_API_BASE}/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: { Authorization: getAuthHeader() },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // best-effort cleanup
  }
}
