import type { Meta, StoryObj } from '@storybook/react';
import { PillNav } from './pill-nav';

const meta: Meta<typeof PillNav> = {
  title: 'Navigation/PillNav',
  component: PillNav,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof PillNav>;

export const AdminFloatingBar: Story = {
  args: {
    activeHref: '/admin',
    items: [
      { href: '/admin', label: 'Tổng quan' },
      { href: '/admin/review', label: 'Duyệt bài', badge: 3 },
      { href: '/admin/submissions', label: 'Bài nộp' },
      { href: '/admin/settings', label: 'Thể lệ' },
    ],
  },
};
