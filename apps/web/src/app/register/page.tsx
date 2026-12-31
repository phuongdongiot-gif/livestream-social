'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BadgeCheck,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { RegisterInput, registerSchema } from 'shared';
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

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      phone: '',
      fullName: '',
      employeeCode: '',
      password: '',
    },
  });

  const onSubmit = async (values: RegisterInput) => {
    try {
      const auth = await apiClient.register(values);
      setSession(auth);
      toast.success('Đăng ký thành công! Bắt đầu nộp bài ngay.');
      router.push('/submit');
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Đăng ký thất bại';
      toast.error(msg);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-md py-4 sm:py-8">
        <Card className="pop-card shadow-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF9EC9] text-[#4E1313]">
              <UserPlus className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[#4E1313]">
              Đăng ký thi đấu
            </h1>
            <CardDescription>
              Tạo tài khoản nhanh trong 15 giây để tham gia cuộc thi Livestream
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Họ và tên *</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="fullName"
                    autoComplete="name"
                    placeholder="Nguyễn Văn A"
                    className="h-12 text-base sm:text-sm pl-10"
                    {...register('fullName')}
                  />
                </div>
                {errors.fullName && (
                  <p className="text-xs font-medium text-rose-600">
                    {errors.fullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Số điện thoại *</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0912345678"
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
                <Label htmlFor="employeeCode">Mã nhân viên / Mã đại lý (tùy chọn)</Label>
                <div className="relative">
                  <BadgeCheck className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="employeeCode"
                    placeholder="NV-101"
                    className="h-12 text-base sm:text-sm pl-10"
                    {...register('employeeCode')}
                  />
                </div>
                {errors.employeeCode && (
                  <p className="text-xs font-medium text-rose-600">
                    {errors.employeeCode.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Mật khẩu *</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Tối thiểu 6 ký tự"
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
                    Đang tạo tài khoản...
                  </>
                ) : (
                  'Đăng ký tài khoản'
                )}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              Đã có tài khoản?{' '}
              <Link
                href="/login"
                className="font-bold text-[#F05A28] hover:underline"
              >
                Đăng nhập
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
