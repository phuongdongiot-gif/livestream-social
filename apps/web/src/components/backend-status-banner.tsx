'use client';

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  ServerOff,
  Settings2,
  Terminal,
  WifiOff,
} from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { useBackendStatus } from '@/lib/backend-status-context';
import { runtimeApiUrlSchema } from '@/schemas';
import {
  BackendHealthCheckResult,
  validateRuntimeApiUrl,
} from '@/services/http-client';

const CLOUDFLARED_CMD = 'cloudflared tunnel --url http://localhost:4000';

export function BackendStatusBanner() {
  const {
    status,
    isChecking,
    lastError,
    activeApiUrl,
    buildDefaultApiUrl,
    hasCustomOverride,
    isUnconfiguredVercel,
    nextRetryInSec,
    retryNow,
    testApiUrl,
    applyCustomApiUrl,
    resetApiUrl,
  } = useBackendStatus();

  const [configOpen, setConfigOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [testResult, setTestResult] = useState<BackendHealthCheckResult | null>(
    null,
  );
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const openModal = () => {
    setUrlInput(activeApiUrl || buildDefaultApiUrl || '');
    setTestResult(null);
    setConfigOpen(true);
  };

  const handleCopyTunnelCmd = async () => {
    try {
      await navigator.clipboard.writeText(CLOUDFLARED_CMD);
      setCopiedCmd(true);
      toast.success('Đã copy lệnh mở Cloudflare Tunnel!');
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      toast.error('Không thể copy tự động.');
    }
  };

  const handleTestUrl = async () => {
    const check = validateRuntimeApiUrl(urlInput);
    if (!check.valid) {
      toast.error(check.error || 'Địa chỉ API không hợp lệ.');
      return;
    }
    if (check.warning) {
      toast.warning(check.warning);
    }
    setIsTesting(true);
    try {
      const res = await testApiUrl(check.normalized ?? '');
      setTestResult(res);
      if (res.ok) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const schemaCheck = runtimeApiUrlSchema.safeParse({ apiUrl: urlInput });
    if (!schemaCheck.success) {
      toast.error(
        schemaCheck.error.errors[0]?.message || 'Địa chỉ API không hợp lệ.',
      );
      return;
    }
    const check = validateRuntimeApiUrl(schemaCheck.data.apiUrl);
    if (!check.valid) {
      toast.error(check.error || 'Địa chỉ API không hợp lệ.');
      return;
    }
    setIsSaving(true);
    try {
      const res = await applyCustomApiUrl(check.normalized ?? '');
      setTestResult(res);
      if (res.ok) {
        toast.success('Đã lưu địa chỉ Backend và kết nối thành công!');
        setConfigOpen(false);
      } else {
        toast.error(
          'Đã lưu địa chỉ nhưng chưa ping được /api/health. Hãy kiểm tra máy chủ hoặc CORS_ORIGINS.',
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setIsSaving(true);
    try {
      await resetApiUrl();
      setUrlInput(buildDefaultApiUrl || '');
      setTestResult(null);
      toast.info('Đã khôi phục địa chỉ Backend mặc định.');
    } finally {
      setIsSaving(false);
    }
  };

  if (status !== 'offline' && !hasCustomOverride) {
    return null;
  }

  return (
    <>
      {status === 'offline' ? (
        <div
          role="alert"
          className="sticky top-0 z-50 border-b-2 border-[#4E1313]/15 bg-[#4E1313] text-[#FFF9F0] shadow-lg"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#FFA928] text-[#4E1313]">
                {isUnconfiguredVercel ? (
                  <ServerOff className="h-4 w-4" />
                ) : (
                  <WifiOff className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black leading-snug text-[#FFA928]">
                  {isUnconfiguredVercel
                    ? 'Frontend trên Vercel chưa kết nối tới máy chủ Backend'
                    : 'Tạm mất kết nối tới máy chủ Backend'}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-[#FFF9F0]/85 leading-relaxed">
                  {isUnconfiguredVercel
                    ? 'Vui lòng cấu hình biến NEXT_PUBLIC_API_URL trên Vercel hoặc bấm "Đổi địa chỉ Backend" để gắn link Cloudflare Tunnel / Render.'
                    : lastError ||
                      'Máy chủ Backend ở local có thể đang tắt hoặc mất mạng. Phiên đăng nhập của bạn vẫn được giữ an toàn.'}
                  {activeApiUrl ? (
                    <span className="ml-1.5 inline-block rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#9CE2EB]">
                      {activeApiUrl}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void retryNow()}
                disabled={isChecking}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#FFA928] px-3.5 text-xs font-black text-[#4E1313] hover:bg-[#FFB84D] active:scale-95 transition-all disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`}
                />
                {isChecking
                  ? 'Đang thử...'
                  : `Thử lại (${nextRetryInSec}s)`}
              </button>

              <button
                type="button"
                onClick={openModal}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 text-xs font-bold text-[#FFF9F0] hover:bg-white/20 active:scale-95 transition-all"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Đổi địa chỉ Backend
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Subtle indicator when a custom runtime Backend URL override is active & online */
        <div className="border-b border-emerald-200/70 bg-emerald-50/90 text-emerald-950">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-1 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 truncate">
              <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Đang kết nối Backend tùy chỉnh:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-emerald-800 border border-emerald-200">
                {activeApiUrl}
              </code>
            </span>
            <button
              type="button"
              onClick={openModal}
              className="shrink-0 underline underline-offset-2 hover:text-emerald-700 font-bold"
            >
              Cấu hình
            </button>
          </div>
        </div>
      )}

      {/* Runtime Backend URL Switcher & Local-to-Vercel Recovery Modal */}
      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="sm:max-w-lg">
          <div className="mb-4">
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-[#F05A28]" />
              Cấu hình kết nối Máy chủ Backend
            </DialogTitle>
            <DialogDescription>
              Dùng khi Frontend deploy trên Vercel cần trỏ sang Backend Cloud
              (Render/Railway) hoặc PC Local qua Cloudflare Tunnel.
            </DialogDescription>
          </div>

          <form onSubmit={handleSaveUrl} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="runtimeApiUrlInput">
                Địa chỉ Backend API (HTTPS)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="runtimeApiUrlInput"
                  type="url"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder="https://api.tenmiencuaban.com hoặc https://xxx.trycloudflare.com"
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleTestUrl()}
                  disabled={isTesting}
                  className="shrink-0"
                >
                  {isTesting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Test'
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-slate-500">
                Mặc định build hiện tại:{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                  {buildDefaultApiUrl || 'Same-Origin Proxy (/api/*)'}
                </code>
              </p>
            </div>

            {testResult && (
              <div
                className={`flex items-start gap-2 rounded-2xl border p-3 text-xs font-medium ${
                  testResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div className="min-w-0">
                  <p className="font-bold">{testResult.message}</p>
                  <p className="mt-0.5 font-mono text-[10px] opacity-75 truncate">
                    GET {testResult.targetUrl}
                  </p>
                </div>
              </div>
            )}

            {/* Quick Local PC -> Vercel Guide */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-[#F05A28]" />
                Cách nối PC Local lên Vercel trong 10 giây (Cloudflare Tunnel):
              </p>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#111318] px-3 py-2 text-[11px] font-mono text-emerald-300">
                <span className="truncate">{CLOUDFLARED_CMD}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyTunnelCmd()}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20"
                  title="Copy lệnh"
                >
                  {copiedCmd ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Copy link <code className="font-mono">https://*.trycloudflare.com</code> hiện ra dán vào ô trên (nhớ thêm domain Vercel vào <code className="font-mono">CORS_ORIGINS</code> ở Backend). Để chạy 24/7 không phụ thuộc PC, nên deploy Backend lên <strong>Render / Railway</strong> vì DB (Neon), Cache (Upstash) và Ảnh (ImageKit) đều đã ở trên Cloud.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {hasCustomOverride ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleResetDefault()}
                  disabled={isSaving}
                  className="text-slate-600"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Về mặc định
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfigOpen(false)}
                >
                  Đóng
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-[#111318] text-white hover:bg-slate-800"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    'Lưu & Kết nối'
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
