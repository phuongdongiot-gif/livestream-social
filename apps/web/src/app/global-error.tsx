'use client';

import { useEffect } from 'react';
import { captureBrowserException } from '@/lib/sentry';

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureBrowserException(error, {
      boundary: 'global-error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FFF9F0',
          color: '#4E1313',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          padding: '16px',
        }}
      >
        <div
          style={{
            maxWidth: '420px',
            width: '100%',
            background: '#FFFFFF',
            borderRadius: '24px',
            padding: '28px',
            textAlign: 'center',
            border: '2px solid rgba(78, 19, 19, 0.12)',
            boxShadow: '0 10px 28px rgba(78, 19, 19, 0.08)',
          }}
        >
          <h1 style={{ fontSize: '20px', fontWeight: 900, margin: '0 0 8px' }}>
            Ứng dụng tạm gặp lỗi
          </h1>
          <p
            style={{
              fontSize: '14px',
              lineHeight: 1.5,
              opacity: 0.8,
              margin: '0 0 20px',
            }}
          >
            Lỗi đã được ghi nhận tự động. Vui lòng bấm tải lại trang để tiếp tục.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              backgroundColor: '#4E1313',
              color: '#FFF9F0',
              border: 'none',
              borderRadius: '9999px',
              padding: '12px 24px',
              fontSize: '14px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Tải lại ứng dụng
          </button>
        </div>
      </body>
    </html>
  );
}
