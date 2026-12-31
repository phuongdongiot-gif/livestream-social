import type { Meta, StoryObj } from '@storybook/react';
import { RadialGauge } from './radial-gauge';

const meta: Meta<typeof RadialGauge> = {
  title: 'Telemetry/RadialGauge',
  component: RadialGauge,
  tags: ['autodocs'],
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
};

export default meta;
type Story = StoryObj<typeof RadialGauge>;

export const ApprovalRateDial: Story = {
  args: {
    value: 88,
    label: 'Hợp lệ',
    unit: '%',
    actionLabel: 'Làm mới',
    onAction: () => undefined,
  },
};
