import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const INSECURE_DEFAULTS = new Set([
  'super-secret-jwt-key-change-in-production-2026',
  'change-me-to-a-strong-random-secret',
  'replace-with-strong-64-char-random-secret',
  'secret',
  'jwt_secret',
]);

const DEV_FALLBACK_SECRET = 'dev-only-ephemeral-jwt-secret-do-not-use-in-prod-2026';
const logger = new Logger('JwtSecret');

export function resolveJwtSecret(configService: ConfigService): string {
  const configured = configService.get<string>('JWT_SECRET')?.trim();
  const isProd = configService.get<string>('NODE_ENV') === 'production';

  if (isProd) {
    if (!configured || configured.length < 32 || INSECURE_DEFAULTS.has(configured)) {
      throw new Error(
        'FATAL SECURITY ERROR: JWT_SECRET must be explicitly set to a strong random string (>= 32 characters) in production.',
      );
    }
    return configured;
  }

  if (!configured || INSECURE_DEFAULTS.has(configured)) {
    logger.warn(
      'Using development JWT_SECRET fallback. Set a strong 32+ char JWT_SECRET before deploying to production.',
    );
    return configured || DEV_FALLBACK_SECRET;
  }

  return configured;
}
