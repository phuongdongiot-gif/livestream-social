import type { Meta, StoryObj } from '@storybook/react';
import { ProcessingOverlay } from './processing-overlay';

const meta: Meta<typeof ProcessingOverlay> = {
  title: 'Features/ProcessingOverlay',
  component: ProcessingOverlay,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ProcessingOverlay>;

export const StepTwoAiAnalyzing: Story = {
  args: {
    open: true,
    stepIndex: 1,
    uploadPercent: 100,
  },
};
