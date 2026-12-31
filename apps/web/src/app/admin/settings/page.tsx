'use client';

import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  adminResetPasswordSchema,
  AdminUserListItemDto,
  contestConfigSchema,
  UserRole,
} from 'shared';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin-shell';
import { AdminSettingsSkeleton } from '@/components/features/page-skeletons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  GlassCard,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAdminResetPasswordMutation,
  useAdminUsersQuery,
  useContestConfigQuery,
  useUpdateContestConfigMutation,
} from '@/hooks/queries/use-admin';
import { useDebounce } from '@/hooks/use-debounce';
import { ApiError } from '@/utils/error';

function generateFriendlyPassword(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `Live@${digits}`;
}

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<'rules' | 'users'>('rules');
  const { data: config, isLoading } = useContestConfigQuery();
  const updateMutation = useUpdateContestConfigMutation();

  const [maxSessionsPerDay, setMaxSessionsPerDay] = useState(3);
  const [minDurationMinutes, setMinDurationMinutes] = useState(90);
  const [submitWindowHours, setSubmitWindowHours] = useState(24);
  const [projectKeywords, setProjectKeywords] = useState<string[]>([]);
  const [manualReviewAll, setManualReviewAll] = useState(true);
  const [newKeyword, setNewKeyword] = useState('');

  // Admin Users & Password Reset state
  const [userSearch, setUserSearch] = useState('');
  const debouncedUserSearch = useDebounce(userSearch, 250);
  const {
    data: users = [],
    isLoading: isUsersLoading,
    refetch: refetchUsers,
  } = useAdminUsersQuery(debouncedUserSearch, activeTab === 'users');
  const resetPasswordMutation = useAdminResetPasswordMutation();

  const [resetTarget, setResetTarget] = useState<AdminUserListItemDto | null>(
    null,
  );
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [copiedPwd, setCopiedPwd] = useState(false);

  useEffect(() => {
    if (!config) return;
    setMaxSessionsPerDay(config.maxSessionsPerDay);
    setMinDurationMinutes(config.minDurationMinutes);
    setSubmitWindowHours(config.submitWindowHours);
    setProjectKeywords(config.projectKeywords);
    setManualReviewAll(config.manualReviewAll ?? true);
  }, [config]);

  const addKeyword = () => {
    const trimmed = newKeyword.trim();
    if (!trimmed) return;
    if (projectKeywords.includes(trimmed)) {
      setNewKeyword('');
      return;
    }
    setProjectKeywords([...projectKeywords, trimmed]);
    setNewKeyword('');
  };

  const removeKeyword = (kw: string) => {
    setProjectKeywords(projectKeywords.filter((item) => item !== kw));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = contestConfigSchema.safeParse({
      maxSessionsPerDay,
      minDurationMinutes,
      submitWindowHours,
      projectKeywords,
      manualReviewAll,
    });

    if (!parsed.success) {
      toast.error(
        parsed.error.errors[0]?.message || 'Dữ liệu cấu hình không hợp lệ',
      );
      return;
    }

    try {
      await updateMutation.mutateAsync(parsed.data);
      toast.success('Đã cập nhật thể lệ cuộc thi thành công!');
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể lưu cấu hình';
      toast.error(msg);
    }
  };

  const openResetModal = (u: AdminUserListItemDto) => {
    setResetTarget(u);
    setResetNewPassword(generateFriendlyPassword());
    setCopiedPwd(false);
  };

  const handleCopyPassword = async () => {
    if (!resetNewPassword) return;
    try {
      await navigator.clipboard.writeText(resetNewPassword);
      setCopiedPwd(true);
      toast.success('Đã copy mật khẩu mới để gửi cho thí sinh!');
      setTimeout(() => setCopiedPwd(false), 2000);
    } catch {
      toast.error('Không thể copy tự động, vui lòng bôi đen và copy.');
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

  return (
    <AdminShell>
      <div className="max-w-4xl space-y-5 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2">
              <Settings className="h-6 w-6 shrink-0 text-[#F05A28]" />
              Cài đặt Thể lệ &amp; Tài khoản
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Cấu hình chế độ duyệt tay, từ khóa / #hashtag và cấp lại mật khẩu
              khi Sales quên mật khẩu.
            </p>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as 'rules' | 'users')}
            className="w-full sm:w-auto"
          >
            <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex bg-white border border-slate-200/80 p-1">
              <TabsTrigger
                value="rules"
                indicatorClassName="bg-[#111318]"
                className="text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                Thể lệ cuộc thi
              </TabsTrigger>
              <TabsTrigger
                value="users"
                indicatorClassName="bg-[#111318]"
                className="text-xs text-slate-600 data-[state=active]:text-white whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                Tài khoản
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {activeTab === 'rules' ? (
          isLoading ? (
            <AdminSettingsSkeleton />
          ) : (
            <GlassCard variant="strong">
              <CardHeader>
                <CardTitle>Tham số Rule Engine &amp; AI Vision</CardTitle>
                <CardDescription>
                  Các thay đổi có hiệu lực ngay với tất cả bài nộp mới sau khi
                  lưu.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSave} className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="maxSessionsPerDay">
                        Tối đa phiên/ngày
                      </Label>
                      <Input
                        id="maxSessionsPerDay"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={20}
                        value={maxSessionsPerDay}
                        onChange={(e) =>
                          setMaxSessionsPerDay(Number(e.target.value))
                        }
                        className="h-11 font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="minDurationMinutes">
                        Thời lượng tối thiểu (phút)
                      </Label>
                      <Input
                        id="minDurationMinutes"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={1440}
                        value={minDurationMinutes}
                        onChange={(e) =>
                          setMinDurationMinutes(Number(e.target.value))
                        }
                        className="h-11 font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="submitWindowHours">
                        Hạn nộp sau LIVE (giờ)
                      </Label>
                      <Input
                        id="submitWindowHours"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={168}
                        value={submitWindowHours}
                        onChange={(e) =>
                          setSubmitWindowHours(Number(e.target.value))
                        }
                        className="h-11 font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Manual Review All Toggle (Sales-Friendly Mode) */}
                  <div className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-[#F7F9FC] p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#111318]">
                        Chế độ Chờ duyệt tất cả (Admin chấm tay)
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Khi bật, 100% bài nộp của thí sinh sẽ hiển thị trạng
                        thái{' '}
                        <strong className="text-[#111318]">Chờ duyệt</strong>{' '}
                        nhẹ nhàng (không báo Từ chối tức thì gây hoang mang). AI
                        vẫn chạy ngầm đọc số liệu &amp; gợi ý để Admin duyệt
                        nhanh.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={manualReviewAll}
                      aria-label="Bật chế độ chờ duyệt tất cả"
                      onClick={() => setManualReviewAll((v) => !v)}
                      className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                        manualReviewAll ? 'bg-[#111318]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                          manualReviewAll ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <Label>
                      Từ khóa / #Hashtag nội dung dự án (hiển thị cho Sales copy
                      khi LIVE)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        value={newKeyword}
                        onChange={(e) => setNewKeyword(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addKeyword();
                          }
                        }}
                        placeholder="Nhập từ khóa hoặc #hashtag mới..."
                        className="h-11"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={addKeyword}
                        className="h-11 shrink-0 px-4"
                      >
                        <Plus className="h-4 w-4" />
                        Thêm
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {projectKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#171C1B] pl-3 pr-1.5 py-1 text-xs font-semibold text-white"
                        >
                          {kw}
                          <button
                            type="button"
                            onClick={() => removeKeyword(kw)}
                            aria-label={`Xóa ${kw}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/20 active:scale-90"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    className="h-12 w-full sm:w-auto rounded-full bg-[#111318] px-6 text-white font-bold shadow-[0_8px_22px_rgba(17,19,24,0.14)] hover:bg-slate-800"
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Đang lưu...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Lưu cấu hình thể lệ
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </GlassCard>
          )
        ) : (
          <GlassCard variant="strong">
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-[#F05A28]" />
                    Danh sách tài khoản &amp; Cấp lại mật khẩu
                  </CardTitle>
                  <CardDescription>
                    Hỗ trợ đặt lại mật khẩu tức thì cho Sales quên mật khẩu hoặc
                    tài khoản Quản trị.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
                    <Input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm tên, SĐT, mã NV..."
                      className="h-11 pl-9 bg-white"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    onClick={() => void refetchUsers()}
                    title="Làm mới danh sách"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isUsersLoading ? (
                <div className="flex items-center justify-center py-12 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  Đang tải danh sách tài khoản...
                </div>
              ) : users.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  Không tìm thấy tài khoản nào khớp từ khóa.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111318] text-white font-bold text-sm">
                          {u.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-slate-900 truncate">
                              {u.fullName}
                            </p>
                            <Badge
                              variant={
                                u.role === UserRole.ADMIN
                                  ? 'default'
                                  : 'secondary'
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
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            SĐT:{' '}
                            <strong className="text-slate-700">{u.phone}</strong>
                            {u.employeeCode ? ` • Mã NV: ${u.employeeCode}` : ''}
                            {' • '}
                            {u.submissionsCount} bài nộp ({u.approvedSessionsCount}{' '}
                            hợp lệ)
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openResetModal(u)}
                        className="h-10 w-full sm:w-auto shrink-0 rounded-full border-slate-300 font-semibold"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Đặt lại mật khẩu
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </GlassCard>
        )}
      </div>

      {/* Reset Password Modal */}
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
                  className="h-11 font-mono"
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
                  onClick={() => void handleCopyPassword()}
                  title="Copy mật khẩu"
                >
                  {copiedPwd ? (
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
    </AdminShell>
  );
}
