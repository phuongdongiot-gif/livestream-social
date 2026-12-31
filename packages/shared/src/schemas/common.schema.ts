import { z } from 'zod';
import { VALIDATION_LIMITS } from '../constants';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(VALIDATION_LIMITS.PAGE_SIZE_MIN)
    .max(VALIDATION_LIMITS.PAGE_SIZE_MAX)
    .optional()
    .default(20),
});

export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DeleteSubmissionsResult {
  deletedCount: number;
  deletedIds: string[];
}
