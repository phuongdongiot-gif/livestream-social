'use client';

import { AlertCircle, RefreshCw, Trash2 } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { cn } from '@/utils/cn';
import { formatFileSize } from '@/utils/format';

export interface ImageDropzoneProps {
  id: string;
  title: string;
  guide: string;
  badgeText: string;
  icon: React.ReactNode;
  file: File | null;
  previewUrl: string | null;
  error: string | null;
  onSelectFile: (file: File | null, errorMsg?: string | null) => void;
}

export function ImageDropzone({
  id,
  title,
  guide,
  badgeText,
  icon,
  file,
  previewUrl,
  error,
  onSelectFile,
}: ImageDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-black text-[#4E1313]">
          {title}
        </Label>
        <span className="rounded-full bg-[#FFA928]/25 px-2.5 py-0.5 text-[11px] font-extrabold text-[#4E1313]">
          {badgeText}
        </span>
      </div>

      <input
        ref={inputRef}
        id={id}
        data-testid={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onSelectFile(picked, null);
          e.target.value = '';
        }}
      />

      {previewUrl && file ? (
        <div className="relative overflow-hidden rounded-[22px] border border-white/80 bg-[#141918] shadow-sm">
          <img
            src={previewUrl}
            alt={title}
            className="h-56 w-full object-contain bg-[#141918]"
          />
          <div className="flex items-center justify-between gap-2 bg-white/95 px-3.5 py-2.5 border-t border-slate-200/70">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {file.name}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {formatFileSize(file.size)}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 rounded-full px-3.5"
                onClick={() => inputRef.current?.click()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Thay ảnh
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 text-[#F05A28] hover:bg-[#F05A28]/10"
                onClick={() => onSelectFile(null, null)}
                aria-label="Xóa ảnh"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) onSelectFile(dropped, null);
          }}
          className={cn(
            'flex flex-1 min-h-[168px] sm:min-h-[216px] cursor-pointer flex-col items-center justify-center rounded-2xl sm:rounded-[22px] border-2 border-dashed p-4 sm:p-5 text-center transition-all active:scale-[0.98]',
            isDragging
              ? 'border-[#4E1313] bg-[#FFA928]/20'
              : error
                ? 'border-rose-500 bg-rose-50/70 hover:border-rose-600'
                : 'border-[#4E1313]/20 bg-[#FFF9F0]/75 hover:border-[#4E1313] hover:bg-[#FFA928]/10',
          )}
        >
          <div className="mb-2.5 sm:mb-3 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-[#FFA928] text-[#4E1313] shadow-xs">
            {icon}
          </div>
          <p className="text-sm font-black text-[#4E1313]">
            <span className="sm:hidden">Chạm để chọn ảnh từ máy</span>
            <span className="hidden sm:inline">Chạm để chọn ảnh hoặc kéo thả vào đây</span>
          </p>
          <p className="mt-1 max-w-xs text-xs font-medium text-[#4E1313]/70 leading-relaxed">
            {guide}
          </p>
          <p className="mt-2 text-[11px] font-bold text-[#4E1313]/50">
            Hỗ trợ JPG, PNG, WebP • Tối đa 5 MB
          </p>
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#C83D12]">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
