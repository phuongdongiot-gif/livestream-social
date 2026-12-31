import { Skeleton } from '@/components/ui/skeleton';

export default function RootLoading() {
  return (
    <div className="space-y-6" aria-label="Đang tải trang">
      <div className="space-y-2.5">
        <Skeleton tone="contestant" className="h-9 w-56 rounded-xl" />
        <Skeleton tone="contestant" className="h-4 w-80 rounded-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton tone="contestant" className="h-48 rounded-[28px]" />
        <Skeleton tone="contestant" className="h-48 rounded-[28px]" />
      </div>
    </div>
  );
}
