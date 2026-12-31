import {
  adminReviewSchema,
  bulkDeleteSubmissionsSchema,
  contestConfigSchema,
  pruneLogsSchema,
  updateAiLimitsSchema,
} from 'shared';
import { z } from 'zod';

export {
  adminReviewSchema,
  bulkDeleteSubmissionsSchema,
  contestConfigSchema,
  pruneLogsSchema,
  updateAiLimitsSchema,
};

export const updateAiLimitsFormSchema = updateAiLimitsSchema;
export type UpdateAiLimitsFormValues = z.infer<typeof updateAiLimitsSchema>;

/**
 * Runtime Backend API URL override form schema (Vercel <-> Tunnel / Cloud API).
 */
export const runtimeApiUrlSchema = z.object({
  apiUrl: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      {
        message:
          'URL không hợp lệ. Chỉ chấp nhận đường dẫn bắt đầu bằng https:// hoặc http://.',
      },
    ),
});

export type RuntimeApiUrlFormValues = z.infer<typeof runtimeApiUrlSchema>;
