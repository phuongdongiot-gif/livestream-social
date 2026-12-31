import type {
  MySubmissionsResponse,
  Platform,
  SubmissionDto,
  SubmissionStatus,
} from 'shared';

export type {
  MySubmissionsResponse,
  Platform,
  SubmissionDto,
  SubmissionStatus,
};

export interface RegisterLiveLinkPayload {
  platform: Platform;
  channelUrl: string;
  sessionSlot?: number;
}

export interface SubmitProofPayload {
  submissionId: string;
  platform?: Platform;
  channelUrl?: string;
  inLiveImage: File;
  summaryImage: File;
  onUploadProgress?: (percent: number) => void;
}

export interface SubmitLivestreamPayload {
  platform: Platform;
  channelUrl: string;
  inLiveImage: File;
  summaryImage: File;
  onUploadProgress?: (percent: number) => void;
}

export type SubmitLivestreamResult = SubmissionDto & {
  todayCount: number;
  maxPerDay: number;
};

export interface FileValidationResult {
  valid: boolean;
  error: string | null;
}
