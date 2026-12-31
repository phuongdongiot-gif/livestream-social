import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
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

@Injectable()
export class S3Storage implements StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET || 'livestream-contest';
    const region = process.env.S3_REGION || 'auto';
    const endpoint = process.env.S3_ENDPOINT || undefined;

    this.client = new S3Client({
      region,
      endpoint,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      credentials:
        process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
          ? {
              accessKeyId: process.env.S3_ACCESS_KEY_ID,
              secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
            }
          : undefined,
    });

    this.publicBaseUrl = (
      process.env.S3_PUBLIC_URL ||
      (endpoint ? `${endpoint.replace(/\/$/, '')}/${this.bucket}` : `https://${this.bucket}.s3.${region}.amazonaws.com`)
    ).replace(/\/$/, '');
  }

  async upload(file: UploadFileInput): Promise<UploadedFileResult> {
    const ext = MIME_TO_EXT[file.mimeType] || path.extname(file.originalName) || '.bin';
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const safeFolder = file.folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const key = safeFolder ? `${safeFolder}/${filename}` : filename;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimeType,
      }),
    );

    return {
      key,
      url: `${this.publicBaseUrl}/${key}`,
    };
  }

  async readBuffer(key: string): Promise<StoredFileBuffer> {
    const res = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) {
      throw new Error(`Empty object body for storage key ${key}`);
    }
    return {
      buffer: Buffer.from(bytes),
      mimeType: res.ContentType || 'image/jpeg',
    };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }
}
