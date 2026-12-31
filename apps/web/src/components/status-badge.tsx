import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Link2,
  XCircle,
} from 'lucide-react';
import { Platform, SubmissionStatus } from 'shared';
import { Badge } from './ui/badge';
import { PlatformIcon } from './ui/platform-icon';

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  switch (status) {
    case SubmissionStatus.LINK_SUBMITTED:
      return (
        <Badge variant="facebook">
          <Link2 className="h-3.5 w-3.5 shrink-0" />
          Chờ nộp 2 ảnh
        </Badge>
      );
    case SubmissionStatus.APPROVED:
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Hợp lệ
        </Badge>
      );
    case SubmissionStatus.NEEDS_REVIEW:
      return (
        <Badge variant="warning">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          Chờ duyệt
        </Badge>
      );
    case SubmissionStatus.REJECTED:
      return (
        <Badge variant="destructive">
          <XCircle className="h-3.5 w-3.5 shrink-0" />
          Từ chối
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          Đang xử lý
        </Badge>
      );
  }
}

export function PlatformBadge({ platform }: { platform: Platform }) {
  if (platform === Platform.FACEBOOK) {
    return (
      <Badge variant="facebook">
        <PlatformIcon platform={Platform.FACEBOOK} className="h-3.5 w-3.5" />
        Facebook Live
      </Badge>
    );
  }
  return (
    <Badge variant="tiktok">
      <PlatformIcon platform={Platform.TIKTOK} className="h-3.5 w-3.5" />
      TikTok Live
    </Badge>
  );
}
