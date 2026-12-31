import { NextResponse } from 'next/server';
import { Platform, SubmissionStatus } from 'shared';
import { requireAdmin, toErrorResponse } from '@/server/auth';
import { getAdminSubmissions } from '@/server/contest-service';
import { getVietnamDateKey } from '@/server/timezone';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeCsv(val: string): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || undefined) as
      | SubmissionStatus
      | undefined;
    const platform = (searchParams.get('platform') || undefined) as
      | Platform
      | undefined;
    const res = await getAdminSubmissions({
      status,
      platform,
      dateFrom: searchParams.get('dateFrom') || undefined,
      dateTo: searchParams.get('dateTo') || undefined,
      search: searchParams.get('search') || undefined,
      page: 1,
      pageSize: 100,
    });

    const headers = [
      'STT',
      'Họ tên thí sinh',
      'Số điện thoại',
      'Mã NV',
      'Nền tảng',
      'Link LIVE',
      'Thời lượng (phút)',
      'Lượt xem',
      'Tương tác',
      'Trạng thái',
      'Lý do / Ghi chú',
      'Thời gian nộp',
    ];
    const lines = [headers.map(escapeCsv).join(',')];
    res.items.forEach((r, idx) => {
      lines.push(
        [
          String(idx + 1),
          r.user?.fullName ?? '',
          r.user?.phone ?? '',
          r.user?.employeeCode ?? '',
          r.platform,
          r.channelUrl,
          String(r.durationMinutes),
          String(r.viewsCount),
          String(r.interactionsCount),
          r.status,
          r.rejectionReason ?? '',
          r.submittedAt,
        ]
          .map(escapeCsv)
          .join(','),
      );
    });

    const csv = '\uFEFF' + lines.join('\r\n');
    const today = getVietnamDateKey(new Date());
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="livestream-submissions-${today}.csv"`,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
