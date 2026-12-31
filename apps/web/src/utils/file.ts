import { ALLOWED_IMAGE_MIME_TYPES, MAX_UPLOAD_FILE_SIZE_BYTES } from 'shared';
import type { FileValidationResult } from '@/types';
import { formatFileSize } from './format';

export type { FileValidationResult };

export function validateProofImage(file: File | undefined): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'Chưa chọn tệp ảnh.' };
  }
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: 'Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WebP.',
    };
  }
  if (file.size > MAX_UPLOAD_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Dung lượng ảnh (${formatFileSize(file.size)}) vượt quá giới hạn 5 MB.`,
    };
  }
  return { valid: true, error: null };
}
