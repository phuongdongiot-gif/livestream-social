import {
  adminResetPasswordSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from 'shared';
import { z } from 'zod';

export {
  adminResetPasswordSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
};

/**
 * Frontend-specific Change Password form schema extending the shared API schema
 * with `confirmPassword` matching validation (DRY: zero duplicated password rules).
 */
export const changePasswordFormSchema = changePasswordSchema
  .extend({
    confirmPassword: z
      .string()
      .min(1, 'Vui lòng nhập lại mật khẩu mới để xác nhận'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp với mật khẩu mới.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
    path: ['newPassword'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;
