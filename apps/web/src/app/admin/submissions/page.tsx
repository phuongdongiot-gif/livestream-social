'use client';

import { ColumnDef } from '@tanstack/react-table';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Minus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Platform, SubmissionDto, SubmissionStatus } from 'shared';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin-shell';
import { AdminSubmissionsSkeleton } from '@/components/features/page-skeletons';
import { PlatformBadge, StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useAdminSubmissionsQuery,
  useDeleteSubmissionsMutation,
  useExportSubmissionsCsvMutation,
} from '@/hooks/queries/use-admin';
import { useBulkSelection } from '@/hooks/use-bulk-selection';
import { useDebounce } from '@/hooks/use-debounce';
import { cn } from '@/utils/cn';
import { formatVnDateTime, getTodayVnDateInput } from '@/utils/date';
import { triggerBlobDownload } from '@/utils/download';
import { ApiError } from '@/utils/error';
import { formatNumber } from '@/utils/format';

function SelectionCheckbox({
  checked,
  indeterminate = false,
  onChange,
  ariaLabel,
  testId,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  ariaLabel: string;
  testId?: string;
}) {
  const isActive = checked || indeterminate;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      data-testid={testId}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={cn(
        'relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111318] before:absolute before:-inset-2.5 before:content-[""]',
        isActive
          ? 'border-[#111318] bg-[#111318] text-white shadow-xs'
          : 'border-slate-300 bg-white hover:border-[#111318]/60',
      )}
    >
      {indeterminate ? (
        <Minus className="h-3 w-3 stroke-[3]" />
      ) : checked ? (
        <Check className="h-3 w-3 stroke-[3]" />
      ) : null}
    </button>
  );
}

export default function AdminSubmissionsPage() {
  const [status, setStatus] = useState('ALL');
  const [platform, setPlatform] = useState('ALL');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 250);

  const { data, isLoading, isPlaceholderData } = useAdminSubmissionsQuery({
    status,
    platform,
    search: debouncedSearch,
    dateFrom,
    dateTo,
    page,
    pageSize: 15,
  });

  const exportMutation = useExportSubmissionsCsvMutation();
  const deleteMutation = useDeleteSubmissionsMutation();

  const visibleItems = useMemo(() => data?.items ?? [], [data?.items]);
  const visibleIds = useMemo(
    () => visibleItems.map((item) => item.id),
    [visibleItems],
  );

  const selection = useBulkSelection(visibleIds);

  const activeExtraFilterCount =
    (status !== 'ALL' ? 1 : 0) +
    (platform !== 'ALL' ? 1 : 0) +
    (dateFrom !== '' ? 1 : 0) +
    (dateTo !== '' ? 1 : 0);

  const hasActiveFilters =
    activeExtraFilterCount > 0 || search.trim() !== '';

  const resetFilters = () => {
    setStatus('ALL');
    setPlatform('ALL');
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    selection.clear();
  };

  const handleExportCsv = async () => {
    try {
      const blob = await exportMutation.mutateAsync({
        status,
        platform,
        search: debouncedSearch,
        dateFrom,
        dateTo,
        format: 'xlsx',
      });
      triggerBlobDownload(
        blob,
        `bao-cao-livestream-${getTodayVnDateInput()}.xlsx`,
      );
      toast.success('Đã xuất file Excel (.xlsx chuẩn bảng đẹp • 2 sheet) thành công!');
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể xuất file CSV';
      toast.error(msg);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selection.selectedCount === 0) return;
    try {
      const res = await deleteMutation.mutateAsync(selection.selectedIds);
      toast.success(
        `Đã xóa thành công ${res.deletedCount} bài nộp và đồng bộ lại Bảng xếp hạng.`,
      );
      selection.clear();
      setConfirmDeleteOpen(false);
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể xóa các bài nộp đã chọn';
      toast.error(msg);
    }
  };

  const columns = useMemo<ColumnDef<SubmissionDto>[]>(
    () => [
      {
        id: 'select',
        enableSorting: false,
        header: () => (
          <div className="flex items-center justify-center">
            <SelectionCheckbox
              checked={selection.allSelected}
              indeterminate={selection.someSelected}
              onChange={selection.toggleAll}
              ariaLabel="Chọn tất cả bài nộp trong trang"
              testId="select-all-submissions"
            />
          </div>
        ),
        cell: ({ row }) => (
          <div className="flex items-center justify-center">
            <SelectionCheckbox
              checked={selection.isSelected(row.original.id)}
              onChange={() => selection.toggleOne(row.original.id)}
              ariaLabel={`Chọn bài nộp của ${row.original.user?.fullName || 'thí sinh'}`}
              testId={`select-submission-${row.original.id}`}
            />
          </div>
        ),
      },
      {
        id: 'contestant',
        accessorFn: (row) => row.user?.fullName ?? '',
        header: 'Thí sinh',
        cell: ({ row }) => (
          <div className="max-w-[180px]">
            <p className="font-bold text-[#111318] leading-snug truncate">
              {row.original.user?.fullName}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {row.original.user?.phone}
              {row.original.user?.employeeCode
                ? ` • ${row.original.user.employeeCode}`
                : ''}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'platform',
        header: 'Nền tảng',
        enableSorting: false,
        cell: ({ row }) => <PlatformBadge platform={row.original.platform} />,
      },
      {
        accessorKey: 'durationMinutes',
        header: 'Thời lượng',
        cell: ({ row }) => (
          <span className="font-semibold text-[#111318] tabular-nums whitespace-nowrap">
            {row.original.durationMinutes} phút
          </span>
        ),
      },
      {
        accessorKey: 'viewsCount',
        header: 'Lượt xem',
        cell: ({ row }) => (
          <span className="font-semibold text-[#111318] tabular-nums">
            {formatNumber(row.original.viewsCount)}
          </span>
        ),
      },
      {
        accessorKey: 'interactionsCount',
        header: 'Tương tác',
        cell: ({ row }) => (
          <span className="font-semibold text-[#111318] tabular-nums">
            {formatNumber(row.original.interactionsCount)}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Trạng thái',
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'submittedAt',
        header: 'Thời gian nộp',
        cell: ({ row }) => (
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {formatVnDateTime(row.original.submittedAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-right">
            <Link
              href={`/admin/review?id=${row.original.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-[#111318] shadow-xs hover:bg-slate-50 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Xem / Duyệt
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            </Link>
          </div>
        ),
      },
    ],
    [selection],
  );

  const totalCount = data?.total ?? 0;

  return (
    <AdminShell>
      <div className="space-y-5 sm:space-y-6 pb-20 min-w-0">
        {/* Editorial Clean Header Row matching Dashboard */}
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#111318]">
              Tất cả Bài nộp
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Tổng cộng{' '}
              <strong className="text-[#111318] tabular-nums">
                {formatNumber(totalCount)}
              </strong>{' '}
              bản ghi khớp bộ lọc hiện tại (UTC+7).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 shadow-xs hover:bg-slate-50 hover:text-[#111318] active:scale-95 transition-all"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Xóa lọc
              </button>
            )}

            {/* Custom Dashboard-Style Excel Export Pill */}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exportMutation.isPending}
              className="group flex-1 sm:flex-none inline-flex h-11 items-center justify-center gap-2.5 rounded-full bg-[#111318] pl-1.5 pr-4 text-xs font-bold text-white shadow-[0_8px_22px_rgba(17,19,24,0.14)] hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 transition-all"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D9F7C6] text-[#162914] transition-transform group-hover:scale-105">
                {exportMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
              </span>
              <span>Xuất Excel (.xlsx)</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white/95 tabular-nums">
                {formatNumber(totalCount)}
              </span>
            </button>
          </div>
        </div>

        {/* Dashboard-Style Airy White Filter Card (Collapsible Extra Filters on Mobile) */}
        <section className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 space-y-3 sm:space-y-0">
          {/* Mobile Search + Compact Filter Drawer Toggle */}
          <div className="flex items-center gap-2 sm:hidden">
            <div className="relative flex flex-1 items-center">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tên, SĐT, mã NV..."
                aria-label="Tìm kiếm bài nộp"
                className="h-11 rounded-full border-transparent bg-[#F3F5F9] pl-4 pr-11 text-xs font-medium text-[#111318] placeholder:text-slate-400 focus-visible:border-slate-300 focus-visible:bg-white"
              />
              <span className="pointer-events-none absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-white">
                <Search className="h-3.5 w-3.5" />
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className={cn(
                'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all active:scale-95',
                mobileFiltersOpen || activeExtraFilterCount > 0
                  ? 'border-[#111318] bg-[#111318] text-white'
                  : 'border-slate-200 bg-white text-[#111318]',
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Lọc
              {activeExtraFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white text-[#111318] px-1 text-[10px] font-black tabular-nums">
                  {activeExtraFilterCount}
                </span>
              )}
            </button>
          </div>

          <div
            className={cn(
              'grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-5 sm:gap-3.5',
              !mobileFiltersOpen && 'hidden sm:grid',
            )}
          >
            <div className="hidden sm:block space-y-1.5">
              <Label
                htmlFor="filter-search"
                className="text-xs font-bold text-slate-600"
              >
                Tìm kiếm
              </Label>
              <div className="relative flex items-center">
                <Input
                  id="filter-search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tên, SĐT, mã NV..."
                  className="h-11 rounded-full border-transparent bg-[#F3F5F9] pl-4 pr-11 text-xs font-medium text-[#111318] placeholder:text-slate-400 focus-visible:border-slate-300 focus-visible:bg-white"
                />
                <span className="pointer-events-none absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#111318] text-white">
                  <Search className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600">
                Trạng thái
              </Label>
              <Select
                value={status}
                onValueChange={(val) => {
                  setStatus(val);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Lọc trạng thái"
                  className="h-11 rounded-full border-slate-200/80 bg-[#F3F5F9] text-xs font-semibold text-[#111318]"
                >
                  <SelectValue placeholder="Tất cả trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                  <SelectItem value={SubmissionStatus.LINK_SUBMITTED}>
                    Chờ nộp 2 ảnh (B1)
                  </SelectItem>
                  <SelectItem value={SubmissionStatus.APPROVED}>Hợp lệ</SelectItem>
                  <SelectItem value={SubmissionStatus.NEEDS_REVIEW}>
                    Chờ duyệt
                  </SelectItem>
                  <SelectItem value={SubmissionStatus.REJECTED}>Từ chối</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-600">
                Nền tảng
              </Label>
              <Select
                value={platform}
                onValueChange={(val) => {
                  setPlatform(val);
                  setPage(1);
                }}
              >
                <SelectTrigger
                  aria-label="Lọc nền tảng"
                  className="h-11 rounded-full border-slate-200/80 bg-[#F3F5F9] text-xs font-semibold text-[#111318]"
                >
                  <SelectValue placeholder="Tất cả nền tảng" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả nền tảng</SelectItem>
                  <SelectItem value={Platform.TIKTOK}>TikTok Live</SelectItem>
                  <SelectItem value={Platform.FACEBOOK}>Facebook Live</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="filter-date-from"
                className="text-xs font-bold text-slate-600"
              >
                Từ ngày
              </Label>
              <Input
                id="filter-date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-11 rounded-full border-transparent bg-[#F3F5F9] px-4 text-xs font-semibold text-[#111318]"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="filter-date-to"
                className="text-xs font-bold text-slate-600"
              >
                Đến ngày
              </Label>
              <Input
                id="filter-date-to"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="h-11 rounded-full border-transparent bg-[#F3F5F9] px-4 text-xs font-semibold text-[#111318]"
              />
            </div>
          </div>
        </section>

        {/* DataTable (Desktop) & Selectable Cards (Mobile) */}
        {isLoading ? (
          <AdminSubmissionsSkeleton />
        ) : !data || visibleItems.length === 0 ? (
          <EmptyState
            className="admin-card rounded-2xl sm:rounded-[28px]"
            icon={<Search className="h-6 w-6 text-[#111318]" />}
            title="Không tìm thấy bài nộp phù hợp"
            description="Thử thay đổi bộ lọc trạng thái, nền tảng hoặc khoảng thời gian."
          />
        ) : (
          <div
            className={cn(
              'space-y-4 transition-opacity duration-200',
              isPlaceholderData && 'opacity-70',
            )}
          >
            {/* Mobile Select-All Strip */}
            <div className="flex items-center justify-between px-1 md:hidden">
              <div className="inline-flex items-center gap-2">
                <SelectionCheckbox
                  checked={selection.allSelected}
                  indeterminate={selection.someSelected}
                  onChange={selection.toggleAll}
                  ariaLabel="Chọn tất cả bài nộp"
                />
                <button
                  type="button"
                  onClick={selection.toggleAll}
                  className="text-xs font-bold text-[#111318]"
                >
                  {selection.allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả trang này'}
                </button>
              </div>
              {selection.selectedCount > 0 && (
                <span className="rounded-full bg-[#111318] px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  Đã chọn {selection.selectedCount}
                </span>
              )}
            </div>

            <div className="hidden md:block">
              <DataTable
                columns={columns}
                data={visibleItems}
                getRowId={(row) => row.id}
                className="admin-card rounded-2xl sm:rounded-[28px]"
              />
            </div>

            <div className="space-y-3 md:hidden">
              {visibleItems.map((item) => {
                const checked = selection.isSelected(item.id);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'admin-card rounded-2xl p-4 space-y-3 transition-all',
                      checked && 'ring-2 ring-[#111318] bg-[#F8FAFF]',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="pt-0.5">
                          <SelectionCheckbox
                            checked={checked}
                            onChange={() => selection.toggleOne(item.id)}
                            ariaLabel={`Chọn bài nộp của ${item.user?.fullName || 'thí sinh'}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#111318] truncate">
                            {item.user?.fullName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.user?.phone}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <PlatformBadge platform={item.platform} />
                      <span className="tabular-nums font-medium">
                        {item.durationMinutes} phút •{' '}
                        {formatNumber(item.viewsCount)} lượt xem
                      </span>
                    </div>
                    <Link
                      href={`/admin/review?id=${item.id}`}
                      className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#111318] text-xs font-bold text-white hover:bg-slate-800 active:scale-[0.98] transition-all"
                    >
                      Xem chi tiết / Hậu kiểm
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between pt-1">
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                Trang <strong className="text-[#111318]">{data.page}</strong> /{' '}
                {data.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-full bg-white border-slate-200 px-4 text-[#111318] hover:bg-slate-50"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-full bg-white border-slate-200 px-4 text-[#111318] hover:bg-slate-50"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sau
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Bulk Action Bar (Spring Slide-Up above Mobile Bottom Nav) */}
      <AnimatePresence>
        {selection.selectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            data-testid="bulk-action-bar"
            className="fixed bottom-[84px] lg:bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 sm:gap-2.5 rounded-full border border-slate-800/40 bg-[#111318] py-2 pl-2.5 pr-2 sm:pl-3 sm:pr-2.5 text-white shadow-[0_18px_42px_rgba(17,19,24,0.32)]"
          >
            <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-[#D7D9FF] px-2 text-xs font-extrabold text-[#141628] tabular-nums">
              {selection.selectedCount}
            </span>
            <span className="text-xs font-semibold whitespace-nowrap pr-0.5">
              <span className="hidden sm:inline">bài nộp </span>đã chọn
            </span>

            <button
              type="button"
              onClick={selection.clear}
              className="inline-flex h-10 items-center gap-1 rounded-full bg-white/10 px-3 text-xs font-bold text-white/85 hover:bg-white/20 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bỏ chọn</span>
            </button>

            <button
              type="button"
              data-testid="bulk-delete-open-btn"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-rose-500 px-3.5 sm:px-4 text-xs font-bold text-white shadow-sm hover:bg-rose-600 active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa<span className="hidden sm:inline"> hàng loạt</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Delete Confirmation Modal */}
      <Modal
        open={confirmDeleteOpen}
        onClose={() => !deleteMutation.isPending && setConfirmDeleteOpen(false)}
        title="Xác nhận xóa hàng loạt bài nộp"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl bg-rose-50 p-3.5 border border-rose-200/80">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
            <div className="text-xs text-rose-900 space-y-1 leading-relaxed">
              <p className="font-bold">
                Bạn sắp xóa vĩnh viễn {selection.selectedCount} bài nộp đã chọn.
              </p>
              <p>
                Hành động này sẽ xóa luôn ảnh minh chứng, nhật ký kiểm định và tự động cập nhật lại Bảng xếp hạng. Không thể hoàn tác.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setConfirmDeleteOpen(false)}
              className="rounded-full"
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="bulk-delete-confirm-btn"
              disabled={deleteMutation.isPending}
              onClick={handleConfirmBulkDelete}
              className="rounded-full bg-rose-600 hover:bg-rose-700"
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang xóa...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Xóa {selection.selectedCount} bài nộp
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
