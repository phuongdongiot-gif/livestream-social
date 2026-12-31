'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { SubmissionStatus } from 'shared';
import {
  RegisterLiveLinkPayload,
  submissionsService,
  SubmitLivestreamPayload,
  SubmitProofPayload,
} from '@/services/submissions.service';

export function useMySubmissionsQuery(
  status?: SubmissionStatus,
  enabled = true,
) {
  return useQuery({
    queryKey: ['my-submissions', status ?? 'ALL'],
    queryFn: () => submissionsService.getMySubmissions(status),
    placeholderData: keepPreviousData,
    enabled,
  });
}

async function invalidateSubmissionCaches(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['my-submissions'] }),
    queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-submissions'] }),
    queryClient.invalidateQueries({ queryKey: ['admin-review-queue'] }),
  ]);
}

export function useRegisterLiveLinkMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RegisterLiveLinkPayload) =>
      submissionsService.registerLiveLink(payload),
    onSuccess: () => invalidateSubmissionCaches(queryClient),
  });
}

export function useSubmitProofMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitProofPayload) =>
      submissionsService.submitProof(payload),
    onSuccess: () => invalidateSubmissionCaches(queryClient),
  });
}

export function useSubmitLivestreamMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitLivestreamPayload) =>
      submissionsService.submitLivestream(payload),
    onSuccess: () => invalidateSubmissionCaches(queryClient),
  });
}
