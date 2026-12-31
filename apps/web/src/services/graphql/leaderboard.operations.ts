export const PUBLIC_CONTEST_CONFIG_QUERY = /* GraphQL */ `
  query PublicContestConfig {
    publicContestConfig {
      contestName
      projectName
      maxSessionsPerDay
      minDurationMinutes
      submitWindowHours
      projectKeywords
      manualReviewAll
      rewardPerSessionVnd
      totalPrizePoolVnd
      durationAwardVnd
      contestStartAt
      contestEndAt
      enforceContestWindow
    }
  }
`;

export const LEADERBOARD_QUERY = /* GraphQL */ `
  query Leaderboard(
    $period: String
    $search: String
    $platform: Platform
    $sortBy: String
  ) {
    leaderboard(
      period: $period
      search: $search
      platform: $platform
      sortBy: $sortBy
    ) {
      rank
      userId
      fullName
      employeeCode
      approvedSessions
      totalViews
      totalInteractions
      totalDurationMinutes
      score
      estimatedRewardVnd
    }
  }
`;
