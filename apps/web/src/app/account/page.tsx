'use client';

import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Phone,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { UserRole } from 'shared';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { AccountCardSkeleton } from '@/components/features/page-skeletons';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { changePasswordFormSchema } from '@/schemas';
import { setStoredToken } from '@/services/http-client';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/utils/error';

export default function AccountPage() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isChanging, setIsChanging] = useState(false);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = changePasswordFormSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      toast.error(
        parsed.error.errors[0]?.message || 'Thông tin mật khẩu chưa hợp lệ.',
      );
      return;
    }

    setIsChanging(true);
    try {
      const res = await authService.changePassword({
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      });
      if (res.accessToken) {
        setStoredToken(res.accessToken);
      }
      toast.success(res.message || 'Đổi mật khẩu thành công!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'Không thể đổi mật khẩu. Vui lòng thử lại.',
      );
    } finally {
      setIsChanging(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-5">
        <h1 className="text-2xl font-black uppercase tracking-tight text-[#4E1313]">
          Tài khoản
        </h1>

        {isLoading ? (
          <AccountCardSkeleton />
        ) : !user ? (
          <Card>
            <CardContent className="p-8 text-center space-y-4">
              <UserCircle2 className="mx-auto h-12 w-12 text-slate-300" />
              <p className="text-sm text-slate-600">
                Bạn chưa đăng nhập. Hãy đăng nhập để nộp bài và theo dõi thành
                tích.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Link href="/login" className={cn(buttonVariants(), 'h-11')}>
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}
                >
                  Đăng ký
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFA928] text-[#4E1313] font-black text-lg">
                      {user.fullName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate">{user.fullName}</CardTitle>
                      <p className="text-sm text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone className="h-3.5 w-3.5" /> {user.phone}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      user.role === UserRole.ADMIN ? 'default' : 'secondary'
                    }
                  >
                    {user.role === UserRole.ADMIN
                      ? 'Quản trị viên'
                      : 'Thí sinh'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {user.employeeCode && (
                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm flex justify-between">
                    <span className="text-slate-500">Mã nhân viên / Đại lý</span>
                    <span className="font-semibold text-slate-900">
                      {user.employeeCode}
                    </span>
                  </div>
                )}

                {user.role === UserRole.ADMIN && (
                  <Link
                    href="/admin"
                    className={cn(
                      buttonVariants({ variant: 'default' }),
                      'w-full h-11',
                    )}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Mở Bảng điều khiển Quản trị
                  </Link>
                )}

                <Button
                  variant="outline"
                  className="w-full h-11 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" />
                  Đăng xuất tài khoản
                </Button>
              </CardContent>
            </Card>

            {/* Change Password Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2 text-[#4E1313]">
                      <KeyRound className="h-4 w-4 text-[#FFA928]" />
                      Đổi mật khẩu
                    </CardTitle>
                    <CardDescription>
                      Cập nhật mật khẩu mới (tối thiểu 6 ký tự) để bảo vệ tài
                      khoản.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="h-10 shrink-0 px-3 text-xs text-[#4E1313]/75"
                  >
                    {showPasswords ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Ẩn
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Hiện
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="currentPassword">Mật khẩu hiện tại</Label>
                    <Input
                      id="currentPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Nhập mật khẩu đang sử dụng"
                      className="h-12 text-base sm:text-sm"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="newPassword">Mật khẩu mới</Label>
                    <Input
                      id="newPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Ít nhất 6 ký tự"
                      className="h-12 text-base sm:text-sm"
                      minLength={6}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">
                      Xác nhận mật khẩu mới
                    </Label>
                    <Input
                      id="confirmPassword"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="h-12 text-base sm:text-sm"
                      minLength={6}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12"
                    disabled={isChanging}
                  >
                    {isChanging ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Đang cập nhật...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Cập nhật mật khẩu
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
