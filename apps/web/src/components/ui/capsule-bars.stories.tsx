import type { Meta, StoryObj } from '@storybook/react';
import { CapsuleBars } from './capsule-bars';
import { GlassCard } from './card';

const meta: Meta<typeof CapsuleBars> = {
  title: 'Telemetry/CapsuleBars',
  component: CapsuleBars,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof CapsuleBars>;

export const QualityTelemetry: Story = {
  render: () => (
    <GlassCard className="max-w-md p-5">
      <h3 className="text-base font-bold text-slate-900 mb-4">
        Chỉ số Chất lượng &amp; AI
      </h3>
      <CapsuleBars
        items={[
          { label: 'AI Tin cậy', valueText: '94%', percent: 94, tone: 'cool' },
          { label: 'Chờ duyệt', valueText: '3 bài', percent: 42, tone: 'alert' },
          { label: 'Banner', valueText: '91%', percent: 91, tone: 'cool' },
          { label: '≥ 90 phút', valueText: '86%', percent: 86, tone: 'warm' },
          { label: 'Đúng 24h', valueText: '96%', percent: 96, tone: 'cool' },
        ]}
      />
    </GlassCard>
  ),
};
