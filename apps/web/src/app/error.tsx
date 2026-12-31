'use client';

import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { captureBrowserException } from '@/lib/sentry';

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureBrowserException(error, {
      boundary: 'app-error',
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="theme-contestant flex min-h-screen items-center justify-center p-4">
      <div className="pop-card max-w-md w-full rounded-2xl sm:rounded-[26px] p-6 sm:p-7 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFA928] text-[#4E1313]">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-black text-[#4E1313]">
            Đã xảy ra sự cố hiển thị
          </h1>
          <p className="text-sm font-medium text-[#4E1313]/75 leading-relaxed">
            Hệ thống đã tự động ghi nhận lỗi để đội kỹ thuật xử lý. Bạn hãy bấm
            tải lại trang để tiếp tục nhé.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button onClick={reset} className="rounded-full">
            <RefreshCw className="h-4 w-4" />
            Thử tải lại
          </Button>
          <Link
            href="/"
            className={buttonVariants({
              variant: 'outline',
              className: 'rounded-full',
            })}
          >
            <Home className="h-4 w-4" />
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
