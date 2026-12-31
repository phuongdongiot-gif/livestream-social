import type { Meta, StoryObj } from '@storybook/react';
import { ColumnDef } from '@tanstack/react-table';
import { Platform, SubmissionStatus } from 'shared';
import { PlatformBadge, StatusBadge } from '../status-badge';
import { DataTable } from './data-table';

interface SampleRow {
  id: string;
  name: string;
  platform: Platform;
  durationMinutes: number;
  viewsCount: number;
  status: SubmissionStatus;
}

const columns: ColumnDef<SampleRow>[] = [
  { accessorKey: 'name', header: 'Thí sinh' },
  {
    accessorKey: 'platform',
    header: 'Nền tảng',
    enableSorting: false,
    cell: ({ row }) => <PlatformBadge platform={row.original.platform} />,
  },
  {
    accessorKey: 'durationMinutes',
    header: 'Thời lượng',
    cell: ({ row }) => `${row.original.durationMinutes} phút`,
  },
  {
    accessorKey: 'viewsCount',
    header: 'Lượt xem',
    cell: ({ row }) => row.original.viewsCount.toLocaleString('vi-VN'),
  },
  {
    accessorKey: 'status',
    header: 'Trạng thái',
    enableSorting: false,
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
];

const meta: Meta<typeof DataTable> = {
  title: 'Data/DataTable (TanStack)',
  component: DataTable,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof DataTable>;

export const SortableSubmissionsTable: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={[
        {
          id: '1',
          name: 'Phạm Phương Đông',
          platform: Platform.TIKTOK,
          durationMinutes: 125,
          viewsCount: 14850,
          status: SubmissionStatus.APPROVED,
        },
        {
          id: '2',
          name: 'Nguyễn Minh Anh',
          platform: Platform.FACEBOOK,
          durationMinutes: 142,
          viewsCount: 28400,
          status: SubmissionStatus.NEEDS_REVIEW,
        },
        {
          id: '3',
          name: 'Lê Thị Thu Hà',
          platform: Platform.TIKTOK,
          durationMinutes: 74,
          viewsCount: 5120,
          status: SubmissionStatus.REJECTED,
        },
      ]}
    />
  ),
};
