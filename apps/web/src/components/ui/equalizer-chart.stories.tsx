import type { Meta, StoryObj } from '@storybook/react';
import { GlassCard } from './card';
import { EqualizerChart } from './equalizer-chart';

const meta: Meta<typeof EqualizerChart> = {
  title: 'Telemetry/EqualizerChart',
  component: EqualizerChart,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof EqualizerChart>;

export const DarkSageBento: Story = {
  render: () => (
    <GlassCard variant="sage" className="max-w-md p-5">
      <h3 className="text-base font-bold text-white mb-3">Hoạt động 14 ngày</h3>
      <EqualizerChart
        data={[
          { label: '17/12', primary: 3, secondary: 4 },
          { label: '18/12', primary: 5, secondary: 6 },
          { label: '19/12', primary: 4, secondary: 7 },
          { label: '20/12', primary: 6, secondary: 8 },
          { label: '21/12', primary: 7, secondary: 9 },
          { label: '22/12', primary: 5, secondary: 6 },
          { label: '23/12', primary: 8, secondary: 10 },
          { label: '24/12', primary: 9, secondary: 11 },
          { label: '25/12', primary: 6, secondary: 8 },
          { label: '26/12', primary: 7, secondary: 9 },
          { label: '27/12', primary: 4, secondary: 6 },
          { label: '28/12', primary: 6, secondary: 7 },
          { label: '29/12', primary: 8, secondary: 9 },
          { label: '30/12', primary: 5, secondary: 6 },
        ]}
      />
    </GlassCard>
  ),
};
