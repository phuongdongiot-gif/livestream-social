'use client';

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Cpu,
  KeyRound,
  Lightbulb,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Save,
  Search,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wifi,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ConnectionDiagnosticsDto } from 'shared';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin-shell';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAdminAiLogsQuery,
  useAdminApiLogsQuery,
  useAdminMonitoringOverviewQuery,
  usePruneLogsMutation,
  useTestConnectionsMutation,
  useUpdateAiLimitsMutation,
} from '@/hooks/queries/use-monitoring';
import { useDebounce } from '@/hooks/use-debounce';
import { cn } from '@/utils/cn';
import { formatVnDateShort, formatVnDateTime } from '@/utils/date';
import { ApiError } from '@/utils/error';
import { formatNumber } from '@/utils/format';

function formatUsd(val: number): string {
  if (val === 0) return '$0.00';
  if (val < 0.01) return `$${val.toFixed(5)}`;
  return `$${val.toFixed(4)}`;
}

function MethodPill({ method }: { method: string }) {
  const upper = method.toUpperCase();
  const styles =
    upper === 'GET'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : upper === 'POST'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : upper === 'PATCH' || upper === 'PUT'
          ? 'bg-amber-50 text-amber-800 border-amber-200'
          : upper === 'DELETE'
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-violet-50 text-violet-700 border-violet-200';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider whitespace-nowrap',
        styles,
      )}
    >
      {upper}
    </span>
  );
}

function StatusCodePill({ code }: { code: number }) {
  const styles =
    code >= 500
      ? 'bg-rose-100 text-rose-800'
      : code >= 400
        ? 'bg-amber-100 text-amber-800'
        : 'bg-emerald-100 text-emerald-800';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums whitespace-nowrap',
        styles,
      )}
    >
      {code}
    </span>
  );
}

export default function AdminLogsPage() {
  const [chartMode, setChartMode] = useState<'traffic' | 'tokens'>('traffic');
  const [activeLogTab, setActiveLogTab] = useState<'ai' | 'api'>('ai');

  // AI Logs filter & pagination
  const [aiPage, setAiPage] = useState(1);
  const [aiSuccessFilter, setAiSuccessFilter] = useState<'ALL' | 'true' | 'false'>('ALL');

  // API Logs filter & pagination
  const [apiPage, setApiPage] = useState(1);
  const [apiMethod, setApiMethod] = useState('ALL');
  const [apiStatusGroup, setApiStatusGroup] = useState<
    'ALL' | '2xx' | '4xx' | '5xx' | 'error'
  >('ALL');
  const [apiSearch, setApiSearch] = useState('');
  const debouncedApiSearch = useDebounce(apiSearch, 300);

  // Prune modal
  const [pruneModalDays, setPruneModalDays] = useState<number | null>(null);
  const [connDiagnostics, setConnDiagnostics] =
    useState<ConnectionDiagnosticsDto | null>(null);

  // AI Quota Guard form state
  const [aiPausedInput, setAiPausedInput] = useState(false);
  const [dailyCallLimitInput, setDailyCallLimitInput] = useState('200');
  const [dailyTokenLimitInput, setDailyTokenLimitInput] = useState('500000');
  const [monthlyCostLimitInput, setMonthlyCostLimitInput] = useState('10');

  const {
    data: overview,
    isLoading: overviewLoading,
    isFetching: overviewFetching,
    refetch: refetchOverview,
  } = useAdminMonitoringOverviewQuery(14);

  const updateLimitsMutation = useUpdateAiLimitsMutation();
  const testConnectionsMutation = useTestConnectionsMutation();

  const handleTestConnections = async () => {
    try {
      const res = await testConnectionsMutation.mutateAsync();
      setConnDiagnostics(res);
      if (res.overallStatus === 'HEALTHY') {
        toast.success('Tất cả 4 dịch vụ (Database, Redis, Storage, Gemini AI) đều kết nối khỏe mạnh!');
      } else if (res.overallStatus === 'DEGRADED') {
        toast.warning('Kiểm tra hoàn tất — có dịch vụ đang ở trạng thái cảnh báo.');
      } else {
        toast.error('Phát hiện lỗi kết nối dịch vụ! Vui lòng xem chi tiết bên dưới.');
      }
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể chạy kiểm tra kết nối hệ thống.';
      toast.error(msg);
    }
  };

  const aiGuardData = overview?.aiGuard;
  useEffect(() => {
    if (!aiGuardData) return;
    setAiPausedInput(aiGuardData.aiPaused);
    setDailyCallLimitInput(String(aiGuardData.dailyCallLimit));
    setDailyTokenLimitInput(String(aiGuardData.dailyTokenLimit));
    setMonthlyCostLimitInput(String(aiGuardData.monthlyCostLimitUsd));
  }, [aiGuardData]);

  const {
    data: aiLogs,
    isLoading: aiLogsLoading,
    refetch: refetchAiLogs,
  } = useAdminAiLogsQuery({
    page: aiPage,
    pageSize: 15,
    success: aiSuccessFilter,
  });

  const {
    data: apiLogs,
    isLoading: apiLogsLoading,
    refetch: refetchApiLogs,
  } = useAdminApiLogsQuery({
    page: apiPage,
    pageSize: 20,
    method: apiMethod,
    statusGroup: apiStatusGroup,
    search: debouncedApiSearch,
  });

  const pruneMutation = usePruneLogsMutation();

  const handleRefreshAll = async () => {
    await Promise.all([refetchOverview(), refetchAiLogs(), refetchApiLogs()]);
    toast.success('Đã làm mới thống kê API & nhật ký hệ thống.');
  };

  const handleConfirmPrune = async () => {
    if (pruneModalDays === null) return;
    try {
      const res = await pruneMutation.mutateAsync(pruneModalDays);
      toast.success(
        `Đã dọn ${formatNumber(res.deletedApiLogs)} log API và ${formatNumber(res.deletedAiLogs)} log Gemini AI.`,
      );
      setPruneModalDays(null);
      setAiPage(1);
      setApiPage(1);
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể dọn dẹp log.';
      toast.error(msg);
    }
  };

  const handleSaveAiLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    const calls = Math.max(0, Number.parseInt(dailyCallLimitInput || '0', 10) || 0);
    const tokens = Math.max(0, Number.parseInt(dailyTokenLimitInput || '0', 10) || 0);
    const cost = Math.max(0, Number.parseFloat(monthlyCostLimitInput || '0') || 0);

    try {
      const updated = await updateLimitsMutation.mutateAsync({
        aiPaused: aiPausedInput,
        aiDailyCallLimit: calls,
        aiDailyTokenLimit: tokens,
        aiMonthlyCostLimitUsd: cost,
      });
      toast.success(
        updated.effectivePaused
          ? 'Đã lưu hạn mức! AI Vision hiện đang TẠM DỪNG và chuyển bài nộp sang người kiểm.'
          : 'Đã lưu hạn mức bảo vệ Gemini AI thành công!',
      );
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể cập nhật giới hạn AI.';
      toast.error(msg);
    }
  };

  const guard = overview?.aiGuard;
  const calcPct = (used: number, limit: number) =>
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  const aiTotalPages = Math.max(
    1,
    Math.ceil((aiLogs?.total ?? 0) / (aiLogs?.pageSize ?? 15)),
  );
  const apiTotalPages = Math.max(
    1,
    Math.ceil((apiLogs?.total ?? 0) / (apiLogs?.pageSize ?? 20)),
  );

  const chartData = (overview?.dailyChart ?? []).map((p) => ({
    ...p,
    label: formatVnDateShort(p.date),
  }));

  return (
    <AdminShell>
      <div className="space-y-6 pb-10 min-w-0">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#111318]">
              Giám sát API &amp; Nhật ký
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold',
                  overview?.ai.mockAi
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {overview?.ai.mockAi ? 'Chế độ Mock AI' : 'Gemini Live API'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 font-bold text-slate-700">
                <Cpu className="h-3.5 w-3.5 text-indigo-500" />
                {overview?.ai.activeModel ?? 'gemini-3-flash-preview'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 font-bold text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
                {overview?.ai.hasGeminiKey ? 'API Key: Đã kết nối' : 'Chưa cấu hình Key'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full sm:w-auto sm:flex sm:flex-wrap sm:items-center">
            <Button
              type="button"
              data-testid="test-connections-btn"
              onClick={handleTestConnections}
              disabled={testConnectionsMutation.isPending}
              className="col-span-2 sm:col-span-1 h-11 sm:h-10 rounded-xl sm:rounded-full bg-[#111318] px-4 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Wifi
                className={cn(
                  'h-3.5 w-3.5 text-emerald-400',
                  testConnectionsMutation.isPending && 'animate-pulse',
                )}
              />
              {testConnectionsMutation.isPending
                ? 'Đang test kết nối...'
                : 'Test kết nối hệ thống'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshAll}
              disabled={overviewFetching}
              className="h-10 rounded-xl sm:rounded-full bg-white border-slate-200 px-3.5 text-xs font-bold text-[#111318]"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', overviewFetching && 'animate-spin')}
              />
              Làm mới
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPruneModalDays(30)}
              className="h-10 rounded-xl sm:rounded-full bg-white border-slate-200 px-3.5 text-xs font-bold text-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0 text-rose-500" />
              <span className="truncate">Dọn log (&gt;30n)</span>
            </Button>
          </div>
        </div>

        {/* Live System Connection Diagnostics Matrix */}
        {connDiagnostics && (
          <section
            data-testid="connection-diagnostics-panel"
            className={cn(
              'rounded-2xl sm:rounded-3xl border-2 p-4 sm:p-5 space-y-4',
              connDiagnostics.overallStatus === 'HEALTHY'
                ? 'border-emerald-200 bg-emerald-50/60'
                : connDiagnostics.overallStatus === 'DEGRADED'
                  ? 'border-amber-200 bg-amber-50/60'
                  : 'border-rose-200 bg-rose-50/60',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold',
                    connDiagnostics.overallStatus === 'HEALTHY'
                      ? 'bg-emerald-600 text-white'
                      : connDiagnostics.overallStatus === 'DEGRADED'
                        ? 'bg-amber-500 text-white'
                        : 'bg-rose-600 text-white',
                  )}
                >
                  <Wifi className="h-3.5 w-3.5" />
                  {connDiagnostics.overallStatus === 'HEALTHY'
                    ? 'Hệ thống kết nối ổn định (4/4 OK)'
                    : connDiagnostics.overallStatus === 'DEGRADED'
                      ? 'Có cảnh báo dịch vụ'
                      : 'Phát hiện lỗi kết nối'}
                </span>
                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                  Kiểm tra lúc {formatVnDateTime(connDiagnostics.checkedAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConnDiagnostics(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Ẩn kết quả
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {connDiagnostics.checks.map((item) => (
                <div
                  key={item.key}
                  data-testid={`conn-check-${item.key}`}
                  className="rounded-2xl bg-white border border-slate-200/80 p-3.5 space-y-1.5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#111318]">
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black',
                        item.status === 'OK'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'WARN'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800',
                      )}
                    >
                      {item.status} • {item.latencyMs}ms
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 leading-relaxed">
                    {item.message}
                  </p>
                  {item.details && (
                    <p className="text-[10px] font-bold text-slate-400">
                      {item.details}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4 Pastel KPI Bento Cards (2x2 Compact Grid on Mobile) */}
        {overviewLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-32 sm:h-36 rounded-3xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {/* 1. Gemini Calls */}
            <div className="rounded-2xl sm:rounded-3xl bg-[#EEF2FF] border border-indigo-200/60 p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-indigo-900/75 truncate">
                  Lượt gọi Gemini
                </span>
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums leading-none">
                  {formatNumber(overview?.ai.totalCalls ?? 0)}
                </p>
                <p className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-indigo-950/75 tabular-nums">
                  <span>Hôm nay: <strong>{formatNumber(overview?.ai.callsToday ?? 0)}</strong></span>
                  <span>•</span>
                  <span><strong>{overview?.ai.successRate ?? 100}%</strong> OK</span>
                </p>
              </div>
            </div>

            {/* 2. Gemini Tokens */}
            <div className="rounded-2xl sm:rounded-3xl bg-[#ECFDF5] border border-emerald-200/60 p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-emerald-900/75 truncate">
                  Token AI tiêu thụ
                </span>
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-emerald-600 shadow-xs">
                  <Cpu className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums leading-none">
                  {formatNumber(overview?.ai.totalTokens ?? 0)}
                </p>
                <p className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-emerald-950/75 tabular-nums">
                  <span>In: <strong>{formatNumber(overview?.ai.totalPromptTokens ?? 0)}</strong></span>
                  <span>•</span>
                  <span>Out: <strong>{formatNumber(overview?.ai.totalCompletionTokens ?? 0)}</strong></span>
                </p>
              </div>
            </div>

            {/* 3. Estimated Cost & Latency */}
            <div className="rounded-2xl sm:rounded-3xl bg-[#FFF7ED] border border-amber-200/70 p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-amber-900/75 truncate">
                  Chi phí AI ước tính
                </span>
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-xs">
                  <Coins className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums leading-none truncate">
                  {formatUsd(overview?.ai.estimatedCostUsdTotal ?? 0)}
                </p>
                <p className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-amber-950/75 tabular-nums">
                  <span>≈ <strong>{formatNumber(overview?.ai.estimatedCostVndTotal ?? 0)}₫</strong></span>
                  <span>•</span>
                  <span><strong>{formatNumber(overview?.ai.avgLatencyMs ?? 0)}ms</strong></span>
                </p>
              </div>
            </div>

            {/* 4. Backend API Requests */}
            <div className="rounded-2xl sm:rounded-3xl bg-[#F0F9FF] border border-sky-200/60 p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-xs font-bold text-sky-900/75 truncate">
                  Lưu lượng API
                </span>
                <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-sky-600 shadow-xs">
                  <Server className="h-4 w-4" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums leading-none">
                  {formatNumber(overview?.api.totalRequests ?? 0)}
                </p>
                <p className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-sky-950/75 tabular-nums">
                  <span>Nay: <strong>{formatNumber(overview?.api.requestsToday ?? 0)}</strong></span>
                  <span>•</span>
                  <span><strong>{overview?.api.avgResponseMs ?? 0}ms</strong></span>
                  <span>•</span>
                  <span>
                    Lỗi:{' '}
                    <strong
                      className={
                        (overview?.api.totalErrorRequests ?? 0) > 0
                          ? 'text-rose-600'
                          : ''
                      }
                    >
                      {formatNumber(overview?.api.totalErrorRequests ?? 0)}
                    </strong>
                  </span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Live AI Circuit Breaker Alert Banner when Paused */}
        {guard?.effectivePaused && (
          <div
            data-testid="ai-paused-banner"
            className="rounded-2xl sm:rounded-3xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white">
                <PauseCircle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-black text-amber-950">
                  AI Vision đang TẠM DỪNG — Mọi bài nộp mới tự động chuyển sang người kiểm
                </p>
                <p className="mt-0.5 text-xs font-semibold text-amber-900/85">
                  {guard.pauseReason}
                </p>
              </div>
            </div>
            {guard.aiPaused && (
              <Button
                type="button"
                size="sm"
                disabled={updateLimitsMutation.isPending}
                onClick={async () => {
                  await updateLimitsMutation.mutateAsync({
                    aiPaused: false,
                    aiDailyCallLimit: guard.dailyCallLimit,
                    aiDailyTokenLimit: guard.dailyTokenLimit,
                    aiMonthlyCostLimitUsd: guard.monthlyCostLimitUsd,
                  });
                  toast.success('Đã bật lại AI Vision!');
                }}
                className="rounded-full bg-[#111318] text-white text-xs font-bold px-4"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                Bật lại AI ngay
              </Button>
            )}
          </div>
        )}

        {/* AI Quota Guard & Auto-Pause Circuit Breaker Settings Card */}
        <section className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111318] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                Giới hạn hạn mức AI &amp; Tự động tạm dừng (Circuit Breaker)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Khi vượt bất kỳ ngưỡng nào bên dưới, hệ thống tự động ngắt gọi Gemini AI (không tốn thêm phí) và chuyển bài nộp vào hàng đợi <strong>Chờ duyệt</strong> để Admin kiểm thủ công.
              </p>
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap',
                guard?.effectivePaused
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800',
              )}
            >
              {guard?.effectivePaused ? (
                <>
                  <PauseCircle className="h-3.5 w-3.5" /> Đang tạm dừng AI
                </>
              ) : (
                <>
                  <PlayCircle className="h-3.5 w-3.5" /> AI Đang bật
                </>
              )}
            </span>
          </div>

          {/* 3 Live Usage Bars against Configured Limits */}
          {guard && (
            <div className="grid gap-3 md:grid-cols-3">
              {[
                {
                  label: 'Lượt gọi AI hôm nay (UTC+7)',
                  usedText: `${formatNumber(guard.callsTodayReal)} lượt`,
                  limitText:
                    guard.dailyCallLimit > 0
                      ? `/ ${formatNumber(guard.dailyCallLimit)}`
                      : 'Không giới hạn',
                  pct: calcPct(guard.callsTodayReal, guard.dailyCallLimit),
                  over:
                    guard.dailyCallLimit > 0 &&
                    guard.callsTodayReal >= guard.dailyCallLimit,
                },
                {
                  label: 'Token AI hôm nay (UTC+7)',
                  usedText: `${formatNumber(guard.tokensTodayReal)} token`,
                  limitText:
                    guard.dailyTokenLimit > 0
                      ? `/ ${formatNumber(guard.dailyTokenLimit)}`
                      : 'Không giới hạn',
                  pct: calcPct(guard.tokensTodayReal, guard.dailyTokenLimit),
                  over:
                    guard.dailyTokenLimit > 0 &&
                    guard.tokensTodayReal >= guard.dailyTokenLimit,
                },
                {
                  label: 'Chi phí AI tháng này (ước tính)',
                  usedText: formatUsd(guard.costUsdThisMonth),
                  limitText:
                    guard.monthlyCostLimitUsd > 0
                      ? `/ $${guard.monthlyCostLimitUsd}`
                      : 'Không giới hạn',
                  pct: calcPct(
                    guard.costUsdThisMonth,
                    guard.monthlyCostLimitUsd,
                  ),
                  over:
                    guard.monthlyCostLimitUsd > 0 &&
                    guard.costUsdThisMonth >= guard.monthlyCostLimitUsd,
                },
              ].map((bar) => (
                <div
                  key={bar.label}
                  className={cn(
                    'rounded-2xl border p-3.5 space-y-2',
                    bar.over
                      ? 'border-rose-300 bg-rose-50/70'
                      : 'border-slate-200/70 bg-slate-50/70',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600 truncate">
                      {bar.label}
                    </span>
                    <span
                      className={cn(
                        'font-extrabold tabular-nums whitespace-nowrap',
                        bar.over ? 'text-rose-700' : 'text-[#111318]',
                      )}
                    >
                      {bar.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        bar.over
                          ? 'bg-rose-500'
                          : bar.pct >= 80
                            ? 'bg-amber-500'
                            : 'bg-emerald-500',
                      )}
                      style={{ width: `${bar.pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-bold text-slate-700 tabular-nums">
                    {bar.usedText}{' '}
                    <span className="font-semibold text-slate-500">
                      {bar.limitText}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Editable Limit Controls Form */}
          <form onSubmit={handleSaveAiLimits} className="space-y-4">
            {/* 1-Click Safe Cost-Saving Presets */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                Chọn nhanh gói hạn mức gợi ý (bấm để điền, sau đó bấm Lưu):
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  {
                    id: 'free-safe',
                    title: 'Siêu tiết kiệm / Free Tier',
                    desc: '30 lượt • 100K token/ngày • $1/tháng',
                    aiPaused: false,
                    calls: 30,
                    tokens: 100000,
                    cost: 1,
                    badge: '≤ 25K ₫/tháng',
                  },
                  {
                    id: 'standard',
                    title: 'Tiêu chuẩn (~50 Sales)',
                    desc: '150 lượt • 400K token/ngày • $5/tháng',
                    aiPaused: false,
                    calls: 150,
                    tokens: 400000,
                    cost: 5,
                    badge: 'Khuyên dùng',
                  },
                  {
                    id: 'zero-cost',
                    title: 'Chế độ 0₫ (Người kiểm 100%)',
                    desc: 'Tạm dừng AI • vẫn lọc trùng pHash miễn phí',
                    aiPaused: true,
                    calls: 0,
                    tokens: 0,
                    cost: 0,
                    badge: '0₫ chi phí',
                  },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`ai-preset-${preset.id}`}
                    onClick={() => {
                      setAiPausedInput(preset.aiPaused);
                      setDailyCallLimitInput(String(preset.calls));
                      setDailyTokenLimitInput(String(preset.tokens));
                      setMonthlyCostLimitInput(String(preset.cost));
                      toast.info(
                        `Đã điền mẫu "${preset.title}". Bấm "Lưu hạn mức AI" để áp dụng.`,
                      );
                    }}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-all hover:border-indigo-300 hover:bg-indigo-50/40 active:scale-[0.99] cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-extrabold text-[#111318]">
                        {preset.title}
                      </span>
                      <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700 whitespace-nowrap">
                        {preset.badge}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {preset.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="aiDailyCallLimit" className="text-xs font-bold text-slate-700">
                  Giới hạn lượt gọi AI / ngày
                </Label>
                <Input
                  id="aiDailyCallLimit"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100000}
                  value={dailyCallLimitInput}
                  onChange={(e) => setDailyCallLimitInput(e.target.value)}
                  className="h-11 rounded-xl bg-slate-50 text-xs font-bold tabular-nums"
                />
                <p className="text-[11px] text-slate-400">Nhập 0 = không giới hạn</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="aiDailyTokenLimit" className="text-xs font-bold text-slate-700">
                  Giới hạn Token AI / ngày
                </Label>
                <Input
                  id="aiDailyTokenLimit"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1000000000}
                  step={10000}
                  value={dailyTokenLimitInput}
                  onChange={(e) => setDailyTokenLimitInput(e.target.value)}
                  className="h-11 rounded-xl bg-slate-50 text-xs font-bold tabular-nums"
                />
                <p className="text-[11px] text-slate-400">Nhập 0 = không giới hạn</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="aiMonthlyCostLimitUsd" className="text-xs font-bold text-slate-700">
                  Giới hạn chi phí AI / tháng ($USD)
                </Label>
                <Input
                  id="aiMonthlyCostLimitUsd"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100000}
                  step={0.5}
                  value={monthlyCostLimitInput}
                  onChange={(e) => setMonthlyCostLimitInput(e.target.value)}
                  className="h-11 rounded-xl bg-slate-50 text-xs font-bold tabular-nums"
                />
                <p className="text-[11px] text-slate-400">Nhập 0 = không giới hạn</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 sm:px-4 sm:py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={aiPausedInput}
                  aria-label="Tạm dừng AI Vision thủ công"
                  data-testid="ai-pause-switch"
                  onClick={() => setAiPausedInput((v) => !v)}
                  className={cn(
                    'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                    aiPausedInput ? 'bg-amber-500' : 'bg-slate-300',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                      aiPausedInput ? 'translate-x-6' : 'translate-x-1',
                    )}
                  />
                </button>
                <div>
                  <p className="text-xs font-bold text-[#111318]">
                    Tạm dừng AI thủ công ngay lập tức
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Khi bật, bài nộp không gọi Gemini API và đi thẳng vào hàng đợi để người kiểm.
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={updateLimitsMutation.isPending}
                data-testid="save-ai-limits-btn"
                className="h-11 sm:h-10 w-full sm:w-auto rounded-xl sm:rounded-full bg-[#111318] px-5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5" />
                {updateLimitsMutation.isPending
                  ? 'Đang lưu...'
                  : 'Lưu hạn mức AI'}
              </Button>
            </div>
          </form>

          {/* Smart Cost-Saving Recommendations Box */}
          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-4 space-y-2.5">
            <p className="text-xs font-extrabold text-[#111318] flex items-center gap-1.5">
              <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
              Gợi ý kiểm soát &amp; tối ưu chi phí AI cho Admin
            </p>
            <ul className="grid gap-2 sm:grid-cols-2 text-[11px] text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">Tự nén ảnh 1280px trước khi gửi AI (Đã bật):</strong>{' '}
                  Ảnh chụp điện thoại được tối ưu gọn nhẹ trước khi gọi Gemini, tiết kiệm <strong>40–60% token hình ảnh</strong> (chỉ khoảng ~1.500–2.500 token ≈ 30–60₫/lần).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">Chặn trùng pHash &amp; giới hạn 3/ngày trước AI (Đã bật):</strong>{' '}
                  Ảnh trùng lặp hoặc vượt 3 phiên/ngày bị chặn ngay tại máy chủ, <strong>không tốn 1 token Gemini nào</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">Công thức đặt giới hạn ngày an toàn:</strong>{' '}
                  Lấy <code>Số Sales × 3 phiên × 1,2</code>. Ví dụ 30 Sales → đặt <strong>110 lượt/ngày</strong> &amp; <strong>300.000 token/ngày</strong> để chặn spam.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">Lớp bảo vệ kép trên Google AI Studio:</strong>{' '}
                  Nên bật <em>Budget Alert</em> trên Google Cloud Billing (hoặc dùng khóa Free Tier không gắn thẻ) song song với Circuit Breaker tại đây.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* 2-Column Analytics: 14-Day Chart + Top Endpoints */}
        <div className="grid gap-5 lg:grid-cols-12 min-w-0">
          <div className="lg:col-span-7 min-w-0 overflow-hidden rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#111318] flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-600" />
                  Biểu đồ sử dụng 14 ngày gần nhất
                </h2>
                <p className="text-xs text-slate-500">
                  Theo dõi lưu lượng gọi Backend API và tiêu thụ Gemini Vision theo ngày (UTC+7).
                </p>
              </div>
              <div className="inline-flex rounded-full bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setChartMode('traffic')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer',
                    chartMode === 'traffic'
                      ? 'bg-[#111318] text-white'
                      : 'text-slate-600 hover:text-[#111318]',
                  )}
                >
                  API &amp; AI
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('tokens')}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer',
                    chartMode === 'tokens'
                      ? 'bg-[#111318] text-white'
                      : 'text-slate-600 hover:text-[#111318]',
                  )}
                >
                  Token AI
                </button>
              </div>
            </div>

            <div className="h-64 w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    minTickGap={16}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  {chartMode === 'traffic' && (
                    <Bar
                      dataKey="apiRequests"
                      name="Backend API"
                      fill="#818CF8"
                      radius={[6, 6, 0, 0]}
                    />
                  )}
                  {chartMode === 'traffic' && (
                    <Bar
                      dataKey="aiCalls"
                      name="Gemini AI"
                      fill="#F59E0B"
                      radius={[6, 6, 0, 0]}
                    />
                  )}
                  {chartMode === 'traffic' && (
                    <Bar
                      dataKey="apiErrors"
                      name="API Lỗi"
                      fill="#F43F5E"
                      radius={[6, 6, 0, 0]}
                    />
                  )}
                  {chartMode === 'tokens' && (
                    <Bar
                      dataKey="aiTokens"
                      name="Tổng Token AI"
                      fill="#10B981"
                      radius={[6, 6, 0, 0]}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Endpoints */}
          <div className="lg:col-span-5 min-w-0 overflow-hidden rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#111318]">
                Top Endpoint được gọi nhiều nhất
              </h2>
              <p className="text-xs text-slate-500">
                Thống kê trong 14 ngày gần nhất kèm tốc độ phản hồi trung bình.
              </p>
            </div>

            {!overview?.api.topEndpoints.length ? (
              <div className="rounded-2xl bg-slate-50 p-6 text-center text-xs font-medium text-slate-500">
                Chưa có dữ liệu request API nào được ghi nhận.
              </div>
            ) : (
              <div className="space-y-2.5 min-w-0">
                {overview.api.topEndpoints.map((ep) => (
                  <div
                    key={`${ep.method}-${ep.path}`}
                    className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 rounded-2xl bg-slate-50/90 border border-slate-200/60 px-3 py-2.5 sm:px-3.5 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <MethodPill method={ep.method} />
                      <span
                        title={ep.path}
                        className="text-xs font-bold text-[#111318] truncate min-w-0 flex-1"
                      >
                        {ep.path}
                      </span>
                    </div>
                    <div className="flex items-center justify-end sm:justify-start gap-2 shrink-0 text-[11px] font-bold tabular-nums">
                      <span className="text-slate-900">
                        {formatNumber(ep.count)} lần
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600">{ep.avgMs}ms</span>
                      {ep.errorCount > 0 && (
                        <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] text-rose-700">
                          {ep.errorCount} lỗi
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live Log Explorer */}
        <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/70 p-4 sm:p-6 shadow-[0_8px_28px_rgba(17,19,24,0.04)] min-w-0 overflow-hidden space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={activeLogTab}
              onValueChange={(v) => setActiveLogTab(v as 'ai' | 'api')}
              className="w-full sm:w-auto"
            >
              <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex bg-slate-100 border border-slate-200/80">
                <TabsTrigger
                  value="ai"
                  indicatorClassName="bg-[#111318]"
                  className="px-2 sm:px-3.5 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <span className="hidden sm:inline">Log gọi </span>Gemini AI (
                    {formatNumber(aiLogs?.total ?? 0)})
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="api"
                  indicatorClassName="bg-[#111318]"
                  className="px-2 sm:px-3.5 text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
                >
                  <Server className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    <span className="hidden sm:inline">Log hệ thống </span>API (
                    {formatNumber(apiLogs?.total ?? 0)})
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <button
              type="button"
              onClick={() => setPruneModalDays(0)}
              className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
            >
              Xóa toàn bộ log
            </button>
          </div>

          {/* TAB 1: GEMINI AI USAGE LOGS */}
          {activeLogTab === 'ai' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Select
                  value={aiSuccessFilter}
                  onValueChange={(v) => {
                    setAiSuccessFilter(v as 'ALL' | 'true' | 'false');
                    setAiPage(1);
                  }}
                >
                  <SelectTrigger
                    aria-label="Lọc trạng thái AI"
                    className="h-10 w-44 rounded-full bg-slate-50 text-xs font-semibold"
                  >
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả kết quả</SelectItem>
                    <SelectItem value="true">Thành công</SelectItem>
                    <SelectItem value="false">Gặp lỗi</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {aiLogsLoading ? (
                <Skeleton className="h-52 rounded-2xl" />
              ) : !(aiLogs?.items.length) ? (
                <div className="rounded-2xl bg-slate-50 p-10 text-center text-sm text-slate-500">
                  Chưa có lượt gọi Gemini AI nào được ghi nhận. Khi thí sinh nộp Bước 2 (02 ảnh minh chứng), toàn bộ số token và chi phí sẽ hiện tại đây.
                </div>
              ) : (
                <>
                  {/* Mobile AI Log Cards (< md) */}
                  <div className="space-y-2.5 md:hidden">
                    {aiLogs.items.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-[#111318] truncate">
                                {log.model}
                              </span>
                              {log.isMock && (
                                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                  MOCK
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              {formatVnDateTime(log.createdAt)} • {log.platform ?? '—'}
                            </p>
                          </div>
                          {log.success ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" /> OK
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                              <XCircle className="h-3 w-3" /> Lỗi
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums pt-1 border-t border-slate-200/60">
                          <span className="font-bold text-[#111318]">
                            {formatNumber(log.totalTokens)} tok{' '}
                            <span className="font-normal text-slate-500">
                              ({formatNumber(log.promptTokens)}/{formatNumber(log.completionTokens)})
                            </span>
                          </span>
                          <span className="flex items-center gap-2">
                            <strong className="text-amber-700">{formatUsd(log.estimatedCostUsd)}</strong>
                            <span className="text-slate-500">{formatNumber(log.latencyMs)}ms</span>
                          </span>
                        </div>
                        {log.errorMessage && (
                          <p className="text-[11px] font-semibold text-rose-700 break-words">
                            {log.errorMessage}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop AI Log Table (>= md) */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                        <tr>
                          <th className="px-3 py-3 whitespace-nowrap">Thời gian</th>
                          <th className="px-3 py-3 whitespace-nowrap">Model</th>
                          <th className="px-3 py-3 whitespace-nowrap">Nền tảng</th>
                          <th className="px-3 py-3 whitespace-nowrap">Tokens (In / Out)</th>
                          <th className="px-3 py-3 whitespace-nowrap">Chi phí ước tính</th>
                          <th className="px-3 py-3 whitespace-nowrap">Độ trễ</th>
                          <th className="px-3 py-3 whitespace-nowrap">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {aiLogs.items.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                              {formatVnDateTime(log.createdAt)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-[#111318]">
                                  {log.model}
                                </span>
                                {log.isMock && (
                                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    MOCK
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap font-semibold text-slate-700">
                              {log.platform ?? '—'}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap tabular-nums">
                              <span className="font-bold text-[#111318]">
                                {formatNumber(log.totalTokens)}
                              </span>{' '}
                              <span className="text-slate-500">
                                ({formatNumber(log.promptTokens)} / {formatNumber(log.completionTokens)})
                              </span>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap font-bold text-amber-700 tabular-nums">
                              {formatUsd(log.estimatedCostUsd)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap tabular-nums text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3 text-slate-400" />
                                {formatNumber(log.latencyMs)}ms
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              {log.success ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 whitespace-nowrap">
                                  <CheckCircle2 className="h-3 w-3" /> Thành công
                                </span>
                              ) : (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 whitespace-nowrap">
                                    <XCircle className="h-3 w-3" /> Lỗi
                                  </span>
                                  {log.errorMessage && (
                                    <p className="max-w-[260px] truncate text-[11px] text-rose-700" title={log.errorMessage}>
                                      {log.errorMessage}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="tabular-nums">
                      Trang {aiPage} / {aiTotalPages} ({formatNumber(aiLogs.total)} lượt)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 rounded-full px-3.5"
                        disabled={aiPage <= 1}
                        onClick={() => setAiPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 rounded-full px-3.5"
                        disabled={aiPage >= aiTotalPages}
                        onClick={() => setAiPage((p) => Math.min(aiTotalPages, p + 1))}
                      >
                        Sau <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: BACKEND API REQUEST LOGS */}
          {activeLogTab === 'api' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    value={apiSearch}
                    onChange={(e) => {
                      setApiSearch(e.target.value);
                      setApiPage(1);
                    }}
                    placeholder="Tìm endpoint, GraphQL, SĐT, lỗi..."
                    className="h-10 rounded-full bg-slate-50 pl-9 text-xs"
                  />
                </div>

                <Select
                  value={apiMethod}
                  onValueChange={(v) => {
                    setApiMethod(v);
                    setApiPage(1);
                  }}
                >
                  <SelectTrigger
                    aria-label="Lọc phương thức HTTP"
                    className="h-10 rounded-full bg-slate-50 text-xs font-semibold"
                  >
                    <SelectValue placeholder="Phương thức" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả Method</SelectItem>
                    <SelectItem value="GQL">GraphQL (GQL)</SelectItem>
                    <SelectItem value="GET">GET</SelectItem>
                    <SelectItem value="POST">POST</SelectItem>
                    <SelectItem value="PATCH">PATCH</SelectItem>
                    <SelectItem value="DELETE">DELETE</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={apiStatusGroup}
                  onValueChange={(v) => {
                    setApiStatusGroup(
                      v as 'ALL' | '2xx' | '4xx' | '5xx' | 'error',
                    );
                    setApiPage(1);
                  }}
                >
                  <SelectTrigger
                    aria-label="Lọc mã trạng thái HTTP"
                    className="h-10 rounded-full bg-slate-50 text-xs font-semibold"
                  >
                    <SelectValue placeholder="Mã trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                    <SelectItem value="2xx">2xx Thành công</SelectItem>
                    <SelectItem value="error">Tất cả lỗi (4xx &amp; 5xx)</SelectItem>
                    <SelectItem value="4xx">4xx Lỗi client / quyền</SelectItem>
                    <SelectItem value="5xx">5xx Lỗi server</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {apiLogsLoading ? (
                <Skeleton className="h-52 rounded-2xl" />
              ) : !(apiLogs?.items.length) ? (
                <div className="rounded-2xl bg-slate-50 p-10 text-center text-sm text-slate-500">
                  Không có bản ghi log API nào khớp bộ lọc hiện tại.
                </div>
              ) : (
                <>
                  {/* Mobile API Log Cards (< md) */}
                  <div className="space-y-2.5 md:hidden">
                    {apiLogs.items.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <MethodPill method={log.method} />
                            <StatusCodePill code={log.statusCode} />
                          </div>
                          <span className="text-[11px] font-bold text-slate-600 tabular-nums shrink-0">
                            {formatNumber(log.durationMs)}ms
                          </span>
                        </div>
                        <p
                          className="text-xs font-bold text-[#111318] break-all leading-snug"
                          title={log.operation ? `${log.path} (${log.operation})` : log.path}
                        >
                          {log.operation ? `${log.path} • ${log.operation}` : log.path}
                        </p>
                        {log.errorMessage && (
                          <p className="text-[11px] font-semibold text-rose-600 break-words">
                            {log.errorMessage}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums pt-1 border-t border-slate-200/60">
                          <span>{formatVnDateTime(log.createdAt)}</span>
                          <span className="font-semibold text-slate-700 truncate">
                            {log.userPhone || log.ip || 'Khách'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop API Log Table (>= md) */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                        <tr>
                          <th className="px-3 py-3 whitespace-nowrap">Thời gian</th>
                          <th className="px-3 py-3 whitespace-nowrap">Method</th>
                          <th className="px-3 py-3 whitespace-nowrap">Endpoint / Operation</th>
                          <th className="px-3 py-3 whitespace-nowrap">Status</th>
                          <th className="px-3 py-3 whitespace-nowrap">Phản hồi</th>
                          <th className="px-3 py-3 whitespace-nowrap">Người gọi / IP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {apiLogs.items.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                              {formatVnDateTime(log.createdAt)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <MethodPill method={log.method} />
                            </td>
                            <td className="px-3 py-3 max-w-[300px]">
                              <p
                                className="font-bold text-[#111318] truncate"
                                title={log.operation ? `${log.path} (${log.operation})` : log.path}
                              >
                                {log.operation ? `${log.path} • ${log.operation}` : log.path}
                              </p>
                              {log.errorMessage && (
                                <p
                                  className="text-[11px] font-semibold text-rose-600 truncate mt-0.5"
                                  title={log.errorMessage}
                                >
                                  {log.errorMessage}
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <StatusCodePill code={log.statusCode} />
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap tabular-nums text-slate-600">
                              {formatNumber(log.durationMs)}ms
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                              {log.userPhone ? (
                                <span className="font-semibold text-[#111318]">
                                  {log.userPhone}
                                </span>
                              ) : (
                                <span>{log.ip || 'Khách'}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="tabular-nums">
                      Trang {apiPage} / {apiTotalPages} ({formatNumber(apiLogs.total)} request)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 rounded-full px-3.5"
                        disabled={apiPage <= 1}
                        onClick={() => setApiPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 rounded-full px-3.5"
                        disabled={apiPage >= apiTotalPages}
                        onClick={() => setApiPage((p) => Math.min(apiTotalPages, p + 1))}
                      >
                        Sau <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirm Prune Logs Modal */}
      <Modal
        open={pruneModalDays !== null}
        onClose={() => setPruneModalDays(null)}
        title={
          pruneModalDays === 0
            ? 'Xác nhận xóa toàn bộ nhật ký?'
            : `Dọn nhật ký cũ hơn ${pruneModalDays} ngày?`
        }
        description="Thao tác này chỉ xóa log theo dõi kỹ thuật, hoàn toàn KHÔNG ảnh hưởng đến bài nộp, điểm xếp hạng hay tài khoản người dùng."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs font-semibold text-amber-900 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              {pruneModalDays === 0
                ? 'Toàn bộ lịch sử gọi API và thống kê token Gemini AI sẽ được đặt lại về 0.'
                : `Các bản ghi log API và Gemini AI cũ hơn ${pruneModalDays} ngày sẽ bị xóa vĩnh viễn để giải phóng dung lượng.`}
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPruneModalDays(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pruneMutation.isPending}
              onClick={handleConfirmPrune}
            >
              {pruneMutation.isPending ? 'Đang dọn...' : 'Xác nhận dọn log'}
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
