export const CONTEST_CONFIG_REPOSITORY_PORT = Symbol(
  'CONTEST_CONFIG_REPOSITORY_PORT',
);

export interface DomainContestConfig {
  id: string;
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  aiPaused: boolean;
  aiDailyCallLimit: number;
  aiDailyTokenLimit: number;
  aiMonthlyCostLimitUsd: number;
  updatedAt: Date;
}

export interface UpdateContestConfigRepoInput {
  maxSessionsPerDay: number;
  minDurationMinutes: number;
  submitWindowHours: number;
  projectKeywords: string[];
  manualReviewAll: boolean;
  aiPaused: boolean;
  aiDailyCallLimit: number;
  aiDailyTokenLimit: number;
  aiMonthlyCostLimitUsd: number;
}

export interface ContestConfigRepositoryPort {
  getOrCreateDefault(): Promise<DomainContestConfig>;
  update(input: UpdateContestConfigRepoInput): Promise<DomainContestConfig>;
}
