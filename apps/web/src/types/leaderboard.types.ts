import type {
  LeaderboardEntryDto,
  LeaderboardPeriod,
  LeaderboardSortBy,
  Platform,
} from 'shared';

export type {
  LeaderboardEntryDto,
  LeaderboardPeriod,
  LeaderboardSortBy,
  Platform,
};

export interface LeaderboardQueryParams {
  period?: LeaderboardPeriod;
  search?: string;
  platform?: Platform | 'ALL';
  sortBy?: LeaderboardSortBy;
}

export interface LeaderboardAwardMeta {
  label: string;
  shortLabel: string;
  subtitle: string;
  formula: string;
  medal1: string;
  medal2: string;
  medal3: string;
}
