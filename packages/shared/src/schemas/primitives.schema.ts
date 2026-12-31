import { z } from 'zod';
import { VALIDATION_LIMITS } from '../constants';

export const phoneRegex = /^0\d{8,10}$/;
export const dateKeyRegex = /^\d{4}-\d{2}-\d{2}$/;

export const phoneSchema = z
  .string()
  .trim()
  .regex(phoneRegex, 'Số điện thoại không hợp lệ (bắt đầu bằng 0, 9-11 chữ số)');

export const loginPhoneSchema = z
  .string()
  .trim()
  .regex(phoneRegex, 'Số điện thoại không hợp lệ');

export const fullNameSchema = z
  .string()
  .trim()
  .min(
    VALIDATION_LIMITS.FULL_NAME_MIN,
    `Họ tên phải có ít nhất ${VALIDATION_LIMITS.FULL_NAME_MIN} ký tự`,
  )
  .max(
    VALIDATION_LIMITS.FULL_NAME_MAX,
    `Họ tên tối đa ${VALIDATION_LIMITS.FULL_NAME_MAX} ký tự`,
  );

export const employeeCodeSchema = z
  .string()
  .trim()
  .max(
    VALIDATION_LIMITS.EMPLOYEE_CODE_MAX,
    `Mã nhân viên tối đa ${VALIDATION_LIMITS.EMPLOYEE_CODE_MAX} ký tự`,
  )
  .optional()
  .or(z.literal(''));

export const registerPasswordSchema = z
  .string()
  .min(
    VALIDATION_LIMITS.PASSWORD_MIN,
    `Mật khẩu phải có ít nhất ${VALIDATION_LIMITS.PASSWORD_MIN} ký tự`,
  )
  .max(
    VALIDATION_LIMITS.PASSWORD_MAX,
    `Mật khẩu tối đa ${VALIDATION_LIMITS.PASSWORD_MAX} ký tự`,
  );

export const loginPasswordSchema = z
  .string()
  .min(1, 'Vui lòng nhập mật khẩu');

export const httpUrlSchema = z
  .string()
  .trim()
  .max(
    VALIDATION_LIMITS.CHANNEL_URL_MAX,
    `URL tối đa ${VALIDATION_LIMITS.CHANNEL_URL_MAX} ký tự`,
  )
  .url(
    'Link kênh / phiên LIVE phải là URL hợp lệ (bắt đầu bằng http:// hoặc https://)',
  )
  .refine(
    (val) => /^https?:\/\//i.test(val),
    'Link kênh / phiên LIVE chỉ chấp nhận giao thức http:// hoặc https://',
  );

export const dateKeySchema = z
  .string()
  .trim()
  .regex(dateKeyRegex, 'Định dạng ngày phải là YYYY-MM-DD');

export const nonEmptyIdSchema = z.string().trim().min(1, 'Mã định danh không hợp lệ');

export const nonNegativeIntSchema = (max: number) =>
  z.coerce.number().int().min(0).max(max);
