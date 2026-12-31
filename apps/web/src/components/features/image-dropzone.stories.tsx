import type { Meta, StoryObj } from '@storybook/react';
import { Camera } from 'lucide-react';
import { ImageDropzone } from './image-dropzone';

const meta: Meta<typeof ImageDropzone> = {
  title: 'Features/ImageDropzone',
  component: ImageDropzone,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ImageDropzone>;

export const Empty: Story = {
  args: {
    id: 'story-dropzone',
    title: 'Ảnh 1: Đang phát LIVE',
    badgeText: 'Có banner dự án',
    guide: 'Ảnh chụp màn hình lúc đang phát LIVE hiển thị rõ banner hoặc tên dự án.',
    icon: <Camera className="h-6 w-6" />,
    file: null,
    previewUrl: null,
    error: null,
    onSelectFile: () => undefined,
  },
};

export const WithValidationError: Story = {
  args: {
    ...Empty.args,
    error: 'Dung lượng ảnh (6.4 MB) vượt quá giới hạn 5 MB.',
  },
};
