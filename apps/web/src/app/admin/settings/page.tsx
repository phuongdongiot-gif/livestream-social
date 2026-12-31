'use client';

import {
  Loader2,
  Plus,
  Save,
  Settings,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { contestConfigSchema } from 'shared';
import { toast } from 'sonner';
import { AdminShell } from '@/components/admin-shell';
import { AdminUsersManager } from '@/components/features/admin-users-manager';
import { AdminSettingsSkeleton } from '@/components/features/page-skeletons';
import { Button } from '@/components/ui/button';
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  GlassCard,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useContestConfigQuery,
  useUpdateContestConfigMutation,
} from '@/hooks/queries/use-admin';
import { ApiError } from '@/utils/error';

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

  return (
    <AdminShell>
      <div className="max-w-5xl space-y-5 sm:space-y-6 min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2">
              <Settings className="h-6 w-6 shrink-0 text-[#F05A28]" />
              Cài đặt Thể lệ &amp; Tài khoản
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Cấu hình chế độ duyệt tay, từ khóa / #hashtag và quản trị tài khoản
              người dùng tham gia cuộc thi.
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
          <AdminUsersManager enabled={activeTab === 'users'} />
        )}
      </div>
    </AdminShell>
  );
}
