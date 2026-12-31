import type { Meta, StoryObj } from '@storybook/react';
import { Platform, SubmissionStatus } from 'shared';
import { PlatformBadge, StatusBadge } from '../status-badge';
import { Badge } from './badge';

const meta: Meta<typeof Badge> = {
  title: 'Design System/Badges',
  component: Badge,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const Showcase: Story = {
  render: () => (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={SubmissionStatus.APPROVED} />
        <StatusBadge status={SubmissionStatus.NEEDS_REVIEW} />
        <StatusBadge status={SubmissionStatus.REJECTED} />
        <StatusBadge status={SubmissionStatus.PENDING_AI} />
      </div>
      <div className="flex flex-wrap gap-2">
        <PlatformBadge platform={Platform.TIKTOK} />
        <PlatformBadge platform={Platform.FACEBOOK} />
        <Badge variant="signal">AI Alert</Badge>
        <Badge variant="sage">Đạt chuẩn</Badge>
      </div>
    </div>
  ),
};
