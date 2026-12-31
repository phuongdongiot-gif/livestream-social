import type { Meta, StoryObj } from '@storybook/react';
import { SegmentedProgress } from './segmented-progress';

const meta: Meta<typeof SegmentedProgress> = {
  title: 'Telemetry/SegmentedProgress',
  component: SegmentedProgress,
  tags: ['autodocs'],
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    segments: { control: { type: 'range', min: 10, max: 36, step: 2 } },
    tone: { control: 'select', options: ['signal', 'sage', 'emerald'] },
  },
};

export default meta;
type Story = StoryObj<typeof SegmentedProgress>;

export const TelemetryDefault: Story = {
  args: {
    value: 87,
    segments: 28,
    tone: 'signal',
  },
  decorators: [
    (Story) => (
      <div className="max-w-md p-6 rounded-3xl glass-surface space-y-3">
        <Story />
        <div className="flex justify-between text-xs text-slate-600 tabular-nums">
          <span>Mức hoàn thành</span>
          <strong className="text-slate-950">87.59%</strong>
        </div>
      </div>
    ),
  ],
};

export const DailyQuotaTwoOfThree: Story = {
  args: {
    value: 67,
    segments: 24,
    tone: 'signal',
  },
};
