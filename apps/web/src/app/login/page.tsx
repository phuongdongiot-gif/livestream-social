'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Loader2, Lock, LogIn, Phone } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { LoginInput, loginSchema } from 'shared';
import { toast } from 'sonner';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { apiClient, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { resolvePostLoginRedirect } from '@/utils/auth-redirect';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });

  const onSubmit = async (values: LoginInput) => {
    try {
      const auth = await apiClient.login(values);
      setSession(auth);
      toast.success(`Chào mừng ${auth.user.fullName}!`);

      const target = resolvePostLoginRedirect(
        searchParams.get('next'),
        auth.user.role,
      );
      router.push(target);
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Đăng nhập thất bại';
      toast.error(msg);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md py-4 sm:py-10">
        <Card className="pop-card shadow-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFA928] text-[#4E1313]">
              <LogIn className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#4E1313]">
              Đăng nhập
            </h1>
            <CardDescription>
              Sử dụng số điện thoại đã đăng ký để nộp bài thi Livestream
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Số điện thoại</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0911111111"
                    className="h-12 text-base sm:text-sm pl-10"
                    {...register('phone')}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs font-medium text-rose-600">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Mật khẩu</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className="h-12 text-base sm:text-sm pl-10 pr-12"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:scale-95"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs font-medium text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full h-12 bg-[#4E1313] text-[#FFF9F0] font-black hover:bg-[#6A1B1B]"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang đăng nhập...
                  </>
                ) : (
                  'Đăng nhập'
                )}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              Chưa có tài khoản?{' '}
              <Link
                href="/register"
                className="font-bold text-[#F05A28] hover:underline"
              >
                Đăng ký ngay
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="theme-contestant flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#4E1313]" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
