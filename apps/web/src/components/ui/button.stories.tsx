import type { Meta, StoryObj } from '@storybook/react';
import { RefreshCw, Sparkles, UploadCloud } from 'lucide-react';
import { Button } from './button';

const meta: Meta<typeof Button> = {
  title: 'Design System/Button',
  component: Button,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'signal',
        'sage',
        'glass',
        'outline',
        'success',
        'destructive',
        'secondary',
        'ghost',
      ],
    },
    size: {
      control: 'select',
      options: ['sm', 'default', 'lg', 'icon'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const PrimaryObsidian: Story = {
  args: {
    children: 'Nộp bài LIVE ngay',
    variant: 'default',
  },
};

export const SignalCoral: Story = {
  args: {
    children: (
      <>
        <Sparkles className="h-4 w-4" /> Chấm điểm AI
      </>
    ),
    variant: 'signal',
  },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3 p-4">
      <Button variant="default">
        <UploadCloud className="h-4 w-4" /> Mặc định
      </Button>
      <Button variant="signal">Tín hiệu cam</Button>
      <Button variant="sage">
        <RefreshCw className="h-3.5 w-3.5" /> Làm mới
      </Button>
      <Button variant="glass">Kính mờ</Button>
      <Button variant="outline">Viền sáng</Button>
      <Button variant="success">Duyệt hợp lệ</Button>
      <Button variant="destructive">Từ chối</Button>
      <Button variant="ghost">Ghost</Button>
    </div>
  ),
};
