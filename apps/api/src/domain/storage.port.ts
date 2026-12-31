export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface UploadFileInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  folder: string;
}

export interface UploadedFileResult {
  key: string;
  url: string;
}

export interface StoredFileBuffer {
  buffer: Buffer;
  mimeType: string;
}

export interface StorageService {
  upload(file: UploadFileInput): Promise<UploadedFileResult>;
  readBuffer(key: string): Promise<StoredFileBuffer>;
  delete(key: string): Promise<void>;
}
