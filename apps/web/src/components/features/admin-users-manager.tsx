'use client';

import {
  AlertTriangle,
  Check,
  Copy,
  FileCheck2,
  KeyRound,
  Loader2,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  adminCreateUserSchema,
  adminResetPasswordSchema,
  adminUpdateUserSchema,
  AdminUserListItemDto,
  UserRole,
} from 'shared';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAdminCreateUserMutation,
  useAdminDeleteUserMutation,
  useAdminResetPasswordMutation,
  useAdminUpdateUserMutation,
  useAdminUsersQuery,
} from '@/hooks/queries/use-admin';
import { useDebounce } from '@/hooks/use-debounce';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/utils/cn';
import { formatVnDateShort } from '@/utils/date';
import { ApiError } from '@/utils/error';
import { formatNumber } from '@/utils/format';

function generateFriendlyPassword(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `Live@${digits}`;
}

export function AdminUsersManager({ enabled = true }: { enabled?: boolean }) {
  const { user: currentAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const debouncedSearch = useDebounce(search, 250);

  const {
    data: users = [],
    isLoading,
    isFetching,
    refetch,
  } = useAdminUsersQuery(debouncedSearch, enabled, roleFilter);

  const createMutation = useAdminCreateUserMutation();
  const updateMutation = useAdminUpdateUserMutation();
  const deleteMutation = useAdminDeleteUserMutation();
  const resetPasswordMutation = useAdminResetPasswordMutation();

  // Create Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createFullName, setCreateFullName] = useState('');
  const [createPhone, setCreatePhone] = useState('');
  const [createEmpCode, setCreateEmpCode] = useState('');
  const [createRole, setCreateRole] = useState<UserRole>(UserRole.CONTESTANT);
  const [createPassword, setCreatePassword] = useState('');
  const [copiedCreatePwd, setCopiedCreatePwd] = useState(false);

  // Edit Modal state
  const [editTarget, setEditTarget] = useState<AdminUserListItemDto | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmpCode, setEditEmpCode] = useState('');
  const [editRole, setEditRole] = useState<UserRole>(UserRole.CONTESTANT);

  // Reset Password Modal state
  const [resetTarget, setResetTarget] = useState<AdminUserListItemDto | null>(null);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);

  // Delete Modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminUserListItemDto | null>(null);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === UserRole.ADMIN).length;
    const contestants = total - admins;
    const activeSubmitters = users.filter((u) => u.submissionsCount > 0).length;
    return { total, admins, contestants, activeSubmitters };
  }, [users]);

  const openCreateModal = () => {
    setCreateFullName('');
    setCreatePhone('');
    setCreateEmpCode('');
    setCreateRole(UserRole.CONTESTANT);
    setCreatePassword(generateFriendlyPassword());
    setCopiedCreatePwd(false);
    setCreateOpen(true);
  };

  const openEditModal = (u: AdminUserListItemDto) => {
    setEditTarget(u);
    setEditFullName(u.fullName);
    setEditPhone(u.phone);
    setEditEmpCode(u.employeeCode ?? '');
    setEditRole(u.role);
  };

  const openResetModal = (u: AdminUserListItemDto) => {
    setResetTarget(u);
    setResetNewPassword(generateFriendlyPassword());
    setCopiedResetPwd(false);
  };

  const copyText = async (
    text: string,
    onCopied: (flag: boolean) => void,
  ) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onCopied(true);
      toast.success('Đã sao chép mật khẩu để gửi cho người dùng!');
      window.setTimeout(() => onCopied(false), 2000);
    } catch {
      toast.error('Không thể copy tự động, vui lòng bôi đen để sao chép.');
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = adminCreateUserSchema.safeParse({
      fullName: createFullName,
      phone: createPhone,
      employeeCode: createEmpCode.trim() || undefined,
      role: createRole,
      password: createPassword,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.errors[0]?.message || 'Thông tin tài khoản chưa hợp lệ',
      );
      return;
    }

    try {
      const created = await createMutation.mutateAsync(parsed.data);
      toast.success(
        `Đã tạo tài khoản ${created.fullName} (${created.phone}) thành công!`,
      );
      setCreateOpen(false);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Không thể tạo tài khoản mới.',
      );
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    const parsed = adminUpdateUserSchema.safeParse({
      fullName: editFullName,
      phone: editPhone,
      employeeCode: editEmpCode.trim() || undefined,
      role: editRole,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.errors[0]?.message || 'Thông tin cập nhật chưa hợp lệ',
      );
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync({
        userId: editTarget.id,
        payload: parsed.data,
      });
      toast.success(
        `Đã cập nhật thông tin tài khoản ${updated.fullName} (${updated.phone})!`,
      );
      setEditTarget(null);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Không thể cập nhật tài khoản.',
      );
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;

    const parsed = adminResetPasswordSchema.safeParse({
      newPassword: resetNewPassword,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.errors[0]?.message || 'Mật khẩu mới tối thiểu 6 ký tự',
      );
      return;
    }

    try {
      const res = await resetPasswordMutation.mutateAsync({
        userId: resetTarget.id,
        payload: parsed.data,
      });
      toast.success(res.message);
      setResetTarget(null);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Không thể đặt lại mật khẩu.',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success(res.message);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Không thể xóa tài khoản.',
      );
    }
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* 4 Compact KPI Cards (2x2 on Mobile) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl sm:rounded-3xl bg-[#EEF2FF] border border-indigo-200/60 p-3.5 sm:p-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-indigo-900/75">
            <span className="truncate">Tổng tài khoản</span>
            <Users className="h-4 w-4 shrink-0 text-indigo-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
            {formatNumber(stats.total)}
          </p>
          <p className="text-[11px] font-semibold text-indigo-950/70">
            Theo bộ lọc hiện tại
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-3xl bg-[#ECFDF5] border border-emerald-200/60 p-3.5 sm:p-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-emerald-900/75">
            <span>Thí sinh (Sales)</span>
            <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
            {formatNumber(stats.contestants)}
          </p>
          <p className="text-[11px] font-semibold text-emerald-950/70">
            Tài khoản thi đấu
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-3xl bg-[#FFF7ED] border border-amber-200/70 p-3.5 sm:p-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-amber-900/75">
            <span>Quản trị viên</span>
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
            {formatNumber(stats.admins)}
          </p>
          <p className="text-[11px] font-semibold text-amber-950/70">
            Quyền quản trị
          </p>
        </div>

        <div className="rounded-2xl sm:rounded-3xl bg-[#F0F9FF] border border-sky-200/60 p-3.5 sm:p-5 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-sky-900/75">
            <span>Đã nộp bài</span>
            <FileCheck2 className="h-4 w-4 shrink-0 text-sky-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-[#111318] tabular-nums">
            {formatNumber(stats.activeSubmitters)}
          </p>
          <p className="text-[11px] font-semibold text-sky-950/70">
            Đã có phiên LIVE
          </p>
        </div>
      </div>

      {/* Filter & Actions Bar */}
      <section className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-5 space-y-3.5 min-w-0 overflow-hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs
            value={roleFilter}
            onValueChange={(v) => setRoleFilter(v as 'ALL' | UserRole)}
            className="w-full lg:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:inline-flex bg-slate-100 border border-slate-200/80 p-1">
              <TabsTrigger
                value="ALL"
                indicatorClassName="bg-[#111318]"
                className="text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Tất cả
              </TabsTrigger>
              <TabsTrigger
                value={UserRole.CONTESTANT}
                indicatorClassName="bg-[#111318]"
                className="text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Thí sinh
              </TabsTrigger>
              <TabsTrigger
                value={UserRole.ADMIN}
                indicatorClassName="bg-[#111318]"
                className="text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                Quản trị
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center gap-2 flex-1 sm:flex-none">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên, SĐT, mã NV..."
                  className="h-11 rounded-full bg-[#F3F5F9] pl-10 pr-9 text-base sm:text-xs font-medium border-transparent focus-visible:bg-white focus-visible:border-slate-300"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-2 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => void refetch()}
                disabled={isFetching}
                className="h-11 w-11 shrink-0 rounded-full bg-white border-slate-200"
                title="Làm mới danh sách"
                aria-label="Làm mới danh sách"
              >
                <RefreshCw
                  className={cn('h-4 w-4', isFetching && 'animate-spin')}
                />
              </Button>
            </div>

            <Button
              type="button"
              data-testid="admin-create-user-btn"
              onClick={openCreateModal}
              className="h-11 rounded-full bg-[#111318] px-5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4 text-[#D9F7C6]" />
              Thêm tài khoản
            </Button>
          </div>
        </div>
      </section>

      {/* Users List (Mobile Cards + Desktop Table) */}
      <section className="admin-card rounded-2xl sm:rounded-[28px] p-4 sm:p-6 min-w-0 overflow-hidden">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 py-12 px-4 text-center space-y-2">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-sm font-bold text-slate-700">
              Không tìm thấy tài khoản nào phù hợp.
            </p>
            <p className="text-xs text-slate-500">
              Thử đổi bộ lọc vai trò, xóa từ khóa hoặc bấm &ldquo;Thêm tài khoản&rdquo; để tạo mới.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="space-y-3 md:hidden">
              {users.map((u) => {
                const isSelf = currentAdmin?.id === u.id;
                return (
                  <div
                    key={u.id}
                    data-testid={`admin-user-card-${u.phone}`}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div
                          className={cn(
                            'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold',
                            u.role === UserRole.ADMIN
                              ? 'bg-[#111318] text-white'
                              : 'bg-[#D7D9FF] text-[#141628]',
                          )}
                        >
                          {u.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#111318] leading-snug break-words">
                            {u.fullName}
                          </p>
                          <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 shrink-0" />
                              <strong className="text-slate-700">{u.phone}</strong>
                            </span>
                            {u.employeeCode ? (
                              <span>• {u.employeeCode}</span>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge
                          variant={
                            u.role === UserRole.ADMIN ? 'default' : 'secondary'
                          }
                        >
                          {u.role === UserRole.ADMIN ? (
                            <span className="inline-flex items-center gap-1">
                              <ShieldCheck className="h-3 w-3" />
                              Admin
                            </span>
                          ) : (
                            'Thí sinh'
                          )}
                        </Badge>
                        {isSelf && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                            Đang dùng
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 tabular-nums border-t border-slate-200/70 pt-2">
                      <span>
                        <strong className="text-[#111318]">{u.submissionsCount}</strong> bài nộp (
                        <strong className="text-emerald-700">{u.approvedSessionsCount}</strong> hợp lệ)
                      </span>
                      <span>Tạo: {formatVnDateShort(u.createdAt.slice(0, 10))}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(u)}
                        className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold text-[#111318] px-2"
                      >
                        <Pencil className="h-3.5 w-3.5 shrink-0" />
                        Sửa
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openResetModal(u)}
                        className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold text-[#111318] px-2"
                      >
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        Mật khẩu
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelf}
                        onClick={() => setDeleteTarget(u)}
                        className="h-10 rounded-xl bg-white border-rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 px-2"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        Xóa
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Full Table (>= md) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                  <tr>
                    <th className="px-4 py-3.5 whitespace-nowrap">Tài khoản</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">SĐT / Mã NV</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Vai trò</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Bài nộp</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">Ngày tạo</th>
                    <th className="px-4 py-3.5 text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {users.map((u) => {
                    const isSelf = currentAdmin?.id === u.id;
                    return (
                      <tr
                        key={u.id}
                        data-testid={`admin-user-row-${u.phone}`}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-[170px]">
                            <div
                              className={cn(
                                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold',
                                u.role === UserRole.ADMIN
                                  ? 'bg-[#111318] text-white'
                                  : 'bg-[#D7D9FF] text-[#141628]',
                              )}
                            >
                              {u.fullName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-[#111318] truncate">
                                  {u.fullName}
                                </p>
                                {isSelf && (
                                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                                    Bạn
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                          <p className="font-bold text-[#111318]">{u.phone}</p>
                          <p className="text-[11px] text-slate-500">
                            {u.employeeCode || 'Chưa có mã NV'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Badge
                            variant={
                              u.role === UserRole.ADMIN ? 'default' : 'secondary'
                            }
                          >
                            {u.role === UserRole.ADMIN ? (
                              <span className="inline-flex items-center gap-1">
                                <ShieldCheck className="h-3 w-3" />
                                Quản trị viên
                              </span>
                            ) : (
                              'Thí sinh'
                            )}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                          <span className="font-bold text-[#111318]">
                            {u.submissionsCount}
                          </span>{' '}
                          <span className="text-slate-500">
                            ({u.approvedSessionsCount} hợp lệ)
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-500 tabular-nums">
                          {formatVnDateShort(u.createdAt.slice(0, 10))}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(u)}
                              className="h-9 rounded-full border-slate-200 bg-white px-3 text-xs font-bold text-[#111318]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Sửa
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openResetModal(u)}
                              className="h-9 rounded-full border-slate-200 bg-white px-3 text-xs font-bold text-[#111318]"
                            >
                              <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                              Đặt lại MK
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? 'Không thể tự xóa tài khoản đang đăng nhập'
                                  : 'Xóa tài khoản'
                              }
                              onClick={() => setDeleteTarget(u)}
                              className="h-9 rounded-full border-rose-200 bg-white px-3 text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Xóa
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* ================= MODAL 1: CREATE USER ================= */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <div className="mb-4">
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-[#F05A28]" />
              Thêm tài khoản mới
            </DialogTitle>
            <DialogDescription>
              Tạo nhanh tài khoản Thí sinh (Sales) hoặc Quản trị viên mới.
            </DialogDescription>
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="createUserFullName">Họ và tên *</Label>
              <Input
                id="createUserFullName"
                value={createFullName}
                onChange={(e) => setCreateFullName(e.target.value)}
                placeholder="Nguyễn Minh Anh"
                className="h-11 text-base sm:text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="createUserPhone">Số điện thoại *</Label>
                <Input
                  id="createUserPhone"
                  type="tel"
                  inputMode="tel"
                  value={createPhone}
                  onChange={(e) => setCreatePhone(e.target.value)}
                  placeholder="0912345678"
                  className="h-11 text-base sm:text-sm"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="createUserEmpCode">Mã nhân viên</Label>
                <Input
                  id="createUserEmpCode"
                  value={createEmpCode}
                  onChange={(e) => setCreateEmpCode(e.target.value)}
                  placeholder="NV-101 (tùy chọn)"
                  className="h-11 text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Vai trò tài khoản *</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: UserRole.CONTESTANT, label: 'Thí sinh (Sales)' },
                  { value: UserRole.ADMIN, label: 'Quản trị viên' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCreateRole(opt.value)}
                    className={cn(
                      'h-11 rounded-2xl border-2 text-xs font-bold transition-all active:scale-95',
                      createRole === opt.value
                        ? 'border-[#111318] bg-[#111318] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="createUserPassword">Mật khẩu khởi tạo *</Label>
              <div className="flex gap-2">
                <Input
                  id="createUserPassword"
                  type="text"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  minLength={6}
                  required
                  className="h-11 font-mono text-base sm:text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() => setCreatePassword(generateFriendlyPassword())}
                  title="Tạo mật khẩu ngẫu nhiên"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() => void copyText(createPassword, setCopiedCreatePwd)}
                  title="Copy mật khẩu"
                >
                  {copiedCreatePwd ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full"
                onClick={() => setCreateOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid="confirm-create-user-btn"
                className="h-11 rounded-full bg-[#111318] text-white hover:bg-slate-800"
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang tạo...
                  </>
                ) : (
                  'Tạo tài khoản'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 2: EDIT USER ================= */}
      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <div className="mb-4">
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-[#F05A28]" />
              Chỉnh sửa tài khoản
            </DialogTitle>
            <DialogDescription>
              Cập nhật họ tên, số điện thoại, mã nhân viên hoặc phân quyền.
            </DialogDescription>
          </div>

          <form onSubmit={handleEditSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="editUserFullName">Họ và tên *</Label>
              <Input
                id="editUserFullName"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="h-11 text-base sm:text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="editUserPhone">Số điện thoại *</Label>
                <Input
                  id="editUserPhone"
                  type="tel"
                  inputMode="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="h-11 text-base sm:text-sm"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="editUserEmpCode">Mã nhân viên</Label>
                <Input
                  id="editUserEmpCode"
                  value={editEmpCode}
                  onChange={(e) => setEditEmpCode(e.target.value)}
                  placeholder="Để trống nếu không có"
                  className="h-11 text-base sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Vai trò tài khoản *</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: UserRole.CONTESTANT, label: 'Thí sinh (Sales)' },
                  { value: UserRole.ADMIN, label: 'Quản trị viên' },
                ].map((opt) => {
                  const isSelfDemote =
                    editTarget?.id === currentAdmin?.id &&
                    opt.value !== UserRole.ADMIN;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isSelfDemote}
                      onClick={() => setEditRole(opt.value)}
                      className={cn(
                        'h-11 rounded-2xl border-2 text-xs font-bold transition-all active:scale-95 disabled:opacity-40',
                        editRole === opt.value
                          ? 'border-[#111318] bg-[#111318] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Lưu ý: Khi thay đổi SĐT hoặc Vai trò, hệ thống sẽ tự đăng xuất các phiên cũ của tài khoản này để đảm bảo bảo mật.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full"
                onClick={() => setEditTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                data-testid="confirm-edit-user-btn"
                className="h-11 rounded-full bg-[#111318] text-white hover:bg-slate-800"
              >
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  'Lưu thay đổi'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 3: RESET PASSWORD ================= */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <div className="mb-4">
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#F05A28]" />
              Đặt lại mật khẩu tài khoản
            </DialogTitle>
            <DialogDescription>
              {resetTarget
                ? `Cấp mật khẩu mới cho ${resetTarget.fullName} (SĐT: ${resetTarget.phone}).`
                : ''}
            </DialogDescription>
          </div>

          <form onSubmit={handleConfirmResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="adminResetNewPassword">Mật khẩu mới</Label>
              <div className="flex gap-2">
                <Input
                  id="adminResetNewPassword"
                  type="text"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                  minLength={6}
                  required
                  className="h-11 font-mono text-base sm:text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() => setResetNewPassword(generateFriendlyPassword())}
                  title="Tạo mật khẩu ngẫu nhiên"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() =>
                    void copyText(resetNewPassword, setCopiedResetPwd)
                  }
                  title="Copy mật khẩu"
                >
                  {copiedResetPwd ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                Mẹo: Copy mật khẩu gửi cho Sales qua Zalo/nhóm nội bộ, sau đó
                nhắc Sales tự đổi lại ở mục <strong>Tài khoản</strong>.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full"
                onClick={() => setResetTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={resetPasswordMutation.isPending}
                className="h-11 rounded-full bg-[#111318] text-white hover:bg-slate-800"
              >
                {resetPasswordMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang đặt lại...
                  </>
                ) : (
                  'Xác nhận đặt lại'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL 4: DELETE USER CONFIRMATION ================= */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <div className="mb-4">
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Xác nhận xóa tài khoản
            </DialogTitle>
            <DialogDescription>
              Hành động này không thể hoàn tác.
            </DialogDescription>
          </div>

          {deleteTarget && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1.5 leading-relaxed">
                <p className="font-bold">
                  Bạn sắp xóa vĩnh viễn tài khoản{' '}
                  <span className="underline">{deleteTarget.fullName}</span> (
                  {deleteTarget.phone}).
                </p>
                <p>
                  Toàn bộ{' '}
                  <strong>{deleteTarget.submissionsCount} bài nộp</strong> và ảnh
                  minh chứng của tài khoản này sẽ bị xóa đồng thời cập nhật lại
                  Bảng xếp hạng.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => setDeleteTarget(null)}
                  className="h-11 rounded-full"
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                  data-testid="confirm-delete-user-btn"
                  onClick={() => void handleConfirmDelete()}
                  className="h-11 rounded-full bg-rose-600 hover:bg-rose-700"
                >
                  {deleteMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Đang xóa...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4" />
                      Xóa tài khoản
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
