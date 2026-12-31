import {
  ALLOWED_IMAGE_MIME_TYPES,
  createSubmissionSchema,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  registerLiveLinkSchema,
} from 'shared';
import { z } from 'zod';

export { createSubmissionSchema, registerLiveLinkSchema };

/**
 * Browser File validation schema for proof screenshots (JPG/PNG/WebP, <= 5MB).
 */
export const proofImageFileSchema = z
  .custom<File>((val) => typeof File !== 'undefined' && val instanceof File, {
    message: 'Vui lòng chọn tệp ảnh minh chứng hợp lệ.',
  })
  .refine(
    (file) => (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type),
    {
      message: 'Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WebP.',
    },
  )
  .refine((file) => file.size <= MAX_UPLOAD_FILE_SIZE_BYTES, {
    message: 'Dung lượng ảnh vượt quá giới hạn tối đa 5 MB.',
  });

export const submitProofFormSchema = z.object({
  inLiveImage: proofImageFileSchema,
  summaryImage: proofImageFileSchema,
});

export type SubmitProofFormValues = z.infer<typeof submitProofFormSchema>;
