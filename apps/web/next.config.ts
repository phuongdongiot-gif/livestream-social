import type { NextConfig } from 'next';

const isVercel = Boolean(process.env.VERCEL);
const useVercelServerlessLocal =
  process.env.USE_VERCEL_SERVERLESS_API === 'true';
const configuredInternalApiUrl = process.env.INTERNAL_API_URL?.trim();
const internalApiUrl = (
  configuredInternalApiUrl || 'http://127.0.0.1:4000'
).replace(/\/$/, '');
const isLocalhostInternalUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  internalApiUrl,
);

/**
 * Routing strategy:
 * - On Vercel (default, or if INTERNAL_API_URL points to localhost/127.0.0.1): NO rewrites ->
 *   Next.js App Router handles /api/* and /graphql natively via Serverless Route Handlers
 *   connected directly to Neon PostgreSQL + ImageKit CDN + Upstash Redis (works 24/7 even
 *   when local PC is completely OFF!).
 * - On Local Dev / Docker (or Vercel with a real public INTERNAL_API_URL): `beforeFiles`
 *   rewrites forward /api/*, /graphql, and /uploads/* to the full NestJS backend on :4000.
 */
const shouldProxyToNestBackend =
  !useVercelServerlessLocal &&
  (!isVercel || (Boolean(configuredInternalApiUrl) && !isLocalhostInternalUrl));

const nextConfig: NextConfig = {
  output: isVercel ? undefined : 'standalone',
  poweredByHeader: false,
  transpilePackages: ['shared'],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
        ],
      },
    ];
  },
  async rewrites() {
    if (!shouldProxyToNestBackend) {
      return [];
    }
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${internalApiUrl}/api/:path*`,
        },
        {
          source: '/graphql',
          destination: `${internalApiUrl}/graphql`,
        },
        {
          source: '/uploads/:path*',
          destination: `${internalApiUrl}/uploads/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
