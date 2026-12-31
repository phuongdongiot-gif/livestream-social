import {
  adminReviewSchema,
  bulkDeleteSubmissionsSchema,
  contestConfigSchema,
} from 'shared';
import { z } from 'zod';

export {
  adminReviewSchema,
  bulkDeleteSubmissionsSchema,
  contestConfigSchema,
};

/**
 * AI Quota Circuit Breaker settings form schema for `/admin/logs`.
 */
export const updateAiLimitsFormSchema = z.object({
  aiPaused: z.boolean(),
  aiDailyCallLimit: z.coerce.number().int().min(0).max(100_000),
  aiDailyTokenLimit: z.coerce.number().int().min(0).max(1_000_000_000),
  aiMonthlyCostLimitUsd: z.coerce.number().min(0).max(100_000),
});

export type UpdateAiLimitsFormValues = z.infer<typeof updateAiLimitsFormSchema>;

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
