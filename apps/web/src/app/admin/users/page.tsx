'use client';

import { Users } from 'lucide-react';
import { AdminShell } from '@/components/admin-shell';
import { AdminUsersManager } from '@/components/features/admin-users-manager';

export default function AdminUsersPage() {
  return (
    <AdminShell>
      <div className="space-y-5 sm:space-y-6 min-w-0 pb-6">
        <div>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#111318] flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111318] text-white shadow-xs">
              <Users className="h-5 w-5" />
            </span>
            Quản lý Tài khoản
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
            Thêm mới, chỉnh sửa thông tin, phân quyền Quản trị / Thí sinh, đặt
            lại mật khẩu và quản trị danh sách nhân sự tham gia cuộc thi.
          </p>
        </div>

        <AdminUsersManager />
      </div>
    </AdminShell>
  );
}
