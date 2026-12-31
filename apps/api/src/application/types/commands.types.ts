import { LiveHoursPeriod, Platform } from 'shared';

export interface UploadedMulterFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface SubmitLivestreamCommand {
  userId: string;
  platform: Platform;
  channelUrl: string;
  sessionSlot?: number;
  inLiveImage?: UploadedMulterFile;
  summaryImage?: UploadedMulterFile;
  mockScenario?: string;
}

export interface RegisterLiveLinkCommand {
  userId: string;
  platform: Platform;
  channelUrl: string;
  sessionSlot?: number;
}

export interface SubmitProofCommand {
  userId: string;
  submissionId: string;
  platform?: Platform;
  channelUrl?: string;
  inLiveImage?: UploadedMulterFile;
  summaryImage?: UploadedMulterFile;
  mockScenario?: string;
}

export interface LiveHoursQueryInput {
  period?: LiveHoursPeriod;
  date?: string;
  platform?: Platform;
  includePending?: boolean;
  search?: string;
}

export interface RecordApiRequestInput {
  method: string;
  path: string;
  operation?: string | null;
  statusCode: number;
  durationMs: number;
  userId?: string | null;
  userPhone?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  errorMessage?: string | null;
}

export interface RecordAiUsageInput {
  model: string;
  isMock: boolean;
  success: boolean;
  errorMessage?: string | null;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  latencyMs: number;
  userId?: string | null;
  platform?: string | null;
}
