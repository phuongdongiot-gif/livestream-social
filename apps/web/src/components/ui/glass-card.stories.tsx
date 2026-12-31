import type { Meta, StoryObj } from '@storybook/react';
import { ArrowUpRight } from 'lucide-react';
import { CardContent, CardDescription, CardHeader, CardTitle, GlassCard } from './card';

const meta: Meta<typeof GlassCard> = {
  title: 'Design System/GlassCard',
  component: GlassCard,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GlassCard>;

export const SurfacesComparison: Story = {
  render: () => (
    <div className="grid gap-4 sm:grid-cols-3 max-w-4xl">
      <GlassCard variant="frosted">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Frosted Surface</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-slate-500" />
          </div>
          <CardDescription>Bề mặt kính mờ chuẩn Bento</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-extrabold tabular-nums">123.547</p>
          <p className="text-xs text-slate-500 mt-1">Tổng lượt xem hợp lệ</p>
        </CardContent>
      </GlassCard>

      <GlassCard variant="sage">
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Dark Sage Accent</h2>
            <ArrowUpRight className="h-4 w-4 text-white/75" />
          </div>
          <p className="text-sm text-white/70">Thẻ nhấn tương phản trong lưới 4 thẻ</p>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-extrabold text-[#B9F34C] tabular-nums">87,6%</p>
          <p className="text-xs text-white/75 mt-1">Tỷ lệ đạt chuẩn tự động</p>
        </CardContent>
      </GlassCard>

      <GlassCard variant="strong">
        <CardHeader>
          <CardTitle>Strong Glass Panel</CardTitle>
          <CardDescription>Dùng cho Modal &amp; Inspection Accordion</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-600">
            Độ đục cao hơn giúp đọc bảng thông số sắc nét trên mọi nền.
          </p>
        </CardContent>
      </GlassCard>
    </div>
  ),
};
