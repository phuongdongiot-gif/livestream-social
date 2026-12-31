'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function AdminDashboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Đang tải tổng quan quản trị">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-44 rounded-xl" />
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
      </div>

      {/* 2-Column Asymmetric Bento */}
      <div className="grid gap-5 xl:grid-cols-12 items-start">
        {/* Left: Recent Sessions Pastel Cards */}
        <div className="xl:col-span-4 admin-card rounded-2xl sm:rounded-[28px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <Skeleton className="h-5 w-36 rounded-lg" />
              <Skeleton className="h-3.5 w-48 rounded-full" />
            </div>
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
          <Skeleton className="h-11 w-full rounded-full" />
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="rounded-[22px] bg-slate-100/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-32 rounded-lg" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-48 rounded-full" />
                <div className="flex items-center justify-between pt-1">
                  <Skeleton className="h-6 w-20 rounded-lg" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Performance Chart + Bottom Split */}
        <div className="xl:col-span-8 space-y-5">
          <div className="admin-card rounded-2xl sm:rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-5 w-40 rounded-lg" />
                <Skeleton className="h-3.5 w-64 rounded-full" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-9 w-36 rounded-full" />
                <Skeleton className="h-9 w-9 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-64 w-full rounded-2xl" />
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-1.5 w-full rounded-full" />
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {[0, 1].map((col) => (
              <div
                key={col}
                className="admin-card rounded-2xl sm:rounded-[28px] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-36 rounded-lg" />
                    <Skeleton className="h-3.5 w-48 rounded-full" />
                  </div>
                  <Skeleton className="h-7 w-16 rounded-full" />
                </div>
                <div className="space-y-3.5">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3.5 w-32 rounded-full" />
                        <Skeleton className="h-2 w-full rounded-full" />
                      </div>
                      <Skeleton className="h-6 w-12 rounded-lg shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminReviewSkeleton() {
  return (
    <div className="space-y-5" aria-label="Đang tải hàng đợi hậu kiểm">
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 w-44 rounded-2xl shrink-0" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="admin-card rounded-2xl sm:rounded-[26px] p-5 space-y-4">
            <div className="flex justify-between">
              <Skeleton className="h-5 w-52 rounded-lg" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="admin-card rounded-2xl sm:rounded-[26px] overflow-hidden">
                <div className="flex justify-between p-4 border-b border-slate-100">
                  <Skeleton className="h-4 w-32 rounded-lg" />
                  <Skeleton className="h-4 w-16 rounded-lg" />
                </div>
                <Skeleton className="h-72 w-full rounded-none" />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 admin-card rounded-2xl sm:rounded-[26px] p-6 space-y-5">
          <div className="flex justify-between">
            <div className="space-y-2">
              <Skeleton className="h-5 w-40 rounded-lg" />
              <Skeleton className="h-3.5 w-28 rounded-full" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-11 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-24 w-full rounded-2xl" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-12 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSubmissionsSkeleton() {
  return (
    <div className="space-y-3" aria-label="Đang tải danh sách bài nộp">
      <div className="hidden md:block admin-card rounded-2xl sm:rounded-[26px] p-5 space-y-3">
        <Skeleton className="h-10 w-full rounded-xl" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="grid grid-cols-7 gap-3 py-2">
            <Skeleton className="h-8 col-span-2 rounded-xl" />
            <Skeleton className="h-8 rounded-xl" />
            <Skeleton className="h-8 rounded-xl" />
            <Skeleton className="h-8 rounded-xl" />
            <Skeleton className="h-8 rounded-xl" />
            <Skeleton className="h-8 rounded-xl" />
          </div>
        ))}
      </div>
      <div className="space-y-3 md:hidden">
        {[0, 1, 2].map((i) => (
          <div key={i} className="admin-card rounded-2xl sm:rounded-[24px] p-4 space-y-3">
            <div className="flex justify-between">
              <Skeleton className="h-5 w-32 rounded-lg" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-4 w-48 rounded-full" />
            <Skeleton className="h-9 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSettingsSkeleton() {
  return (
    <div
      className="admin-card rounded-2xl sm:rounded-[28px] p-6 space-y-6"
      aria-label="Đang tải cấu hình thể lệ"
    >
      <div className="space-y-2">
        <Skeleton className="h-5 w-52 rounded-lg" />
        <Skeleton className="h-4 w-80 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="h-11 w-full rounded-2xl" />
          </div>
        ))}
      </div>
      <div className="space-y-2.5">
        <Skeleton className="h-4 w-44 rounded-full" />
        <Skeleton className="h-11 w-full rounded-2xl" />
        <div className="flex flex-wrap gap-2 pt-1">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-7 w-28 rounded-full" />
          ))}
        </div>
      </div>
      <Skeleton className="h-12 w-48 rounded-full" />
    </div>
  );
}

export function LeaderboardSkeleton() {
  return (
    <div className="space-y-6" aria-label="Đang tải bảng xếp hạng">
      <div className="grid gap-4 sm:grid-cols-3 sm:items-end pt-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="pop-card rounded-2xl sm:rounded-[28px] p-5 space-y-4 flex flex-col items-center"
          >
            <Skeleton tone="contestant" className="h-12 w-12 rounded-2xl" />
            <Skeleton tone="contestant" className="h-4 w-32 rounded-full" />
            <Skeleton tone="contestant" className="h-5 w-40 rounded-lg" />
            <div className="grid w-full grid-cols-3 gap-2">
              <Skeleton tone="contestant" className="h-12 rounded-xl" />
              <Skeleton tone="contestant" className="h-12 rounded-xl" />
              <Skeleton tone="contestant" className="h-12 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
      <div className="pop-card rounded-2xl sm:rounded-[26px] p-5 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-1.5">
            <div className="flex items-center gap-3">
              <Skeleton tone="contestant" className="h-8 w-8 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton tone="contestant" className="h-4 w-36 rounded-lg" />
                <Skeleton tone="contestant" className="h-3 w-24 rounded-full" />
              </div>
            </div>
            <Skeleton tone="contestant" className="h-7 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MySubmissionsSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2"
      aria-label="Đang tải lịch sử bài nộp"
    >
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="pop-card rounded-2xl sm:rounded-[26px] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <Skeleton tone="contestant" className="h-6 w-20 rounded-full" />
            <Skeleton tone="contestant" className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton tone="contestant" className="h-3.5 w-36 rounded-full" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton tone="contestant" className="h-14 rounded-xl" />
            <Skeleton tone="contestant" className="h-14 rounded-xl" />
            <Skeleton tone="contestant" className="h-14 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SubmitPageSkeleton() {
  return (
    <div
      className="grid gap-5 lg:grid-cols-12 items-start"
      aria-label="Đang tải biểu mẫu nộp bài"
    >
      <div className="lg:col-span-4 space-y-4">
        <div className="pop-card rounded-2xl sm:rounded-[28px] p-6 space-y-4">
          <Skeleton tone="contestant" className="h-5 w-32 rounded-full" />
          <Skeleton tone="contestant" className="h-8 w-52 rounded-xl" />
          <Skeleton tone="contestant" className="h-5 w-full rounded-full" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton tone="contestant" className="h-8 rounded-full" />
            <Skeleton tone="contestant" className="h-8 rounded-full" />
            <Skeleton tone="contestant" className="h-8 rounded-full" />
          </div>
        </div>
        <div className="pop-card rounded-2xl sm:rounded-[26px] p-5 space-y-3">
          <Skeleton tone="contestant" className="h-5 w-40 rounded-lg" />
          <Skeleton tone="contestant" className="h-4 w-full rounded-full" />
          <Skeleton tone="contestant" className="h-4 w-5/6 rounded-full" />
          <Skeleton tone="contestant" className="h-4 w-4/6 rounded-full" />
        </div>
      </div>

      <div className="lg:col-span-8 pop-card rounded-2xl sm:rounded-[28px] p-6 space-y-5">
        <div className="space-y-2">
          <Skeleton tone="contestant" className="h-6 w-56 rounded-xl" />
          <Skeleton tone="contestant" className="h-4 w-72 rounded-full" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton tone="contestant" className="h-16 rounded-[20px]" />
          <Skeleton tone="contestant" className="h-16 rounded-[20px]" />
        </div>
        <Skeleton tone="contestant" className="h-11 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton tone="contestant" className="h-56 rounded-2xl sm:rounded-[24px]" />
          <Skeleton tone="contestant" className="h-56 rounded-2xl sm:rounded-[24px]" />
        </div>
        <Skeleton tone="contestant" className="h-14 w-full rounded-full" />
      </div>
    </div>
  );
}

export function AccountCardSkeleton() {
  return (
    <div
      className="pop-card rounded-2xl sm:rounded-[26px] p-6 space-y-5"
      aria-label="Đang tải tài khoản"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Skeleton tone="contestant" className="h-12 w-12 rounded-2xl" />
          <div className="space-y-2">
            <Skeleton tone="contestant" className="h-5 w-36 rounded-lg" />
            <Skeleton tone="contestant" className="h-3.5 w-28 rounded-full" />
          </div>
        </div>
        <Skeleton tone="contestant" className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton tone="contestant" className="h-12 w-full rounded-xl" />
      <Skeleton tone="contestant" className="h-11 w-full rounded-full" />
    </div>
  );
}
