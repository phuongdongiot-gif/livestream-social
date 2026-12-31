import type {
  MySubmissionsResponse,
  RegisterLiveLinkPayload,
  SubmissionDto,
  SubmissionStatus,
  SubmitLivestreamPayload,
  SubmitLivestreamResult,
  SubmitProofPayload,
} from '@/types';
import { optimizeProofImageForUpload } from '@/utils/image-compress';
import { graphqlRequest } from './graphql-client';
import {
  MY_SUBMISSIONS_QUERY,
  REGISTER_LIVE_LINK_MUTATION,
} from './graphql/submission.operations';
import { httpClient } from './http-client';

export type {
  RegisterLiveLinkPayload,
  SubmitLivestreamPayload,
  SubmitLivestreamResult,
  SubmitProofPayload,
};

export const submissionsService = {
  /**
   * Step 1 (B1): Register a LIVE session link via GraphQL mutation.
   */
  async registerLiveLink(
    payload: RegisterLiveLinkPayload,
  ): Promise<SubmissionDto> {
    const data = await graphqlRequest<{ registerLiveLink: SubmissionDto }>(
      REGISTER_LIVE_LINK_MUTATION,
      {
        input: {
          platform: payload.platform,
          channelUrl: payload.channelUrl,
          sessionSlot: payload.sessionSlot ?? null,
        },
      },
    );
    return data.registerLiveLink;
  },

  /**
   * Step 2 (B2): Multipart upload of 2 proof screenshots for an existing LINK_SUBMITTED session.
   */
  async submitProof(
    payload: SubmitProofPayload,
  ): Promise<SubmitLivestreamResult> {
    const [inLiveOptimized, summaryOptimized] = await Promise.all([
      optimizeProofImageForUpload(payload.inLiveImage),
      optimizeProofImageForUpload(payload.summaryImage),
    ]);

    const formData = new FormData();
    if (payload.platform) formData.append('platform', payload.platform);
    if (payload.channelUrl) formData.append('channelUrl', payload.channelUrl);
    formData.append('inLiveImage', inLiveOptimized);
    formData.append('summaryImage', summaryOptimized);

    const { data } = await httpClient.post<SubmitLivestreamResult>(
      `/api/submissions/${encodeURIComponent(payload.submissionId)}/proof`,
      formData,
      {
        timeout: 90_000,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (payload.onUploadProgress && evt.total && evt.total > 0) {
            const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
            payload.onUploadProgress(pct);
          }
        },
      },
    );

    return data;
  },

  /**
   * Legacy 1-shot multipart upload (kept for backward compatibility).
   */
  async submitLivestream(
    payload: SubmitLivestreamPayload,
  ): Promise<SubmitLivestreamResult> {
    const [inLiveOptimized, summaryOptimized] = await Promise.all([
      optimizeProofImageForUpload(payload.inLiveImage),
      optimizeProofImageForUpload(payload.summaryImage),
    ]);

    const formData = new FormData();
    formData.append('platform', payload.platform);
    formData.append('channelUrl', payload.channelUrl);
    formData.append('inLiveImage', inLiveOptimized);
    formData.append('summaryImage', summaryOptimized);

    const { data } = await httpClient.post<SubmitLivestreamResult>(
      '/api/submissions',
      formData,
      {
        timeout: 90_000,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (payload.onUploadProgress && evt.total && evt.total > 0) {
            const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
            payload.onUploadProgress(pct);
          }
        },
      },
    );

    return data;
  },

  /**
   * Standardized GraphQL query for contestant submission history + daily 6-part progress.
   */
  async getMySubmissions(
    status?: SubmissionStatus,
  ): Promise<MySubmissionsResponse> {
    const data = await graphqlRequest<{ mySubmissions: MySubmissionsResponse }>(
      MY_SUBMISSIONS_QUERY,
      { status: status ?? null },
    );
    return data.mySubmissions;
  },
};
