export const CONTEST_CONFIG_REPOSITORY_PORT = Symbol(
  'CONTEST_CONFIG_REPOSITORY_PORT',
);

export interface DomainContestConfig {
  id: string;
  contestName: string;
  projectName: string;
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  rewardPerSessionVnd: number;
  totalPrizePoolVnd: number;
  durationAwardVnd: number;
  contestStartAt: Date | null;
  contestEndAt: Date | null;
  enforceContestWindow: boolean;
  aiPaused: boolean;
  aiDailyCallLimit: number;
  aiDailyTokenLimit: number;
  aiMonthlyCostLimitUsd: number;
  updatedAt: Date;
}

export interface UpdateContestConfigRepoInput {
  contestName: string;
  projectName: string;
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  rewardPerSessionVnd: number;
  totalPrizePoolVnd: number;
  durationAwardVnd: number;
  contestStartAt: Date | null;
  contestEndAt: Date | null;
  enforceContestWindow: boolean;
  aiPaused: boolean;
  aiDailyCallLimit: number;
  aiDailyTokenLimit: number;
  aiMonthlyCostLimitUsd: number;
}

export interface ContestConfigRepositoryPort {
  getOrCreateDefault(): Promise<DomainContestConfig>;
  update(input: UpdateContestConfigRepoInput): Promise<DomainContestConfig>;
}
