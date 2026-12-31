'use client';

import { ImageOff } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { cn } from '@/utils/cn';

export interface ProofImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ProofImage({
  src,
  alt,
  className,
  fallbackLabel = 'Ảnh minh chứng không khả dụng',
}: ProofImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex flex-col items-center justify-center gap-2 bg-[#1B2220] px-4 text-center text-slate-300',
          className,
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-slate-200">
          <ImageOff className="h-5 w-5" />
        </div>
        <p className="text-xs font-semibold text-slate-200">{fallbackLabel}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
