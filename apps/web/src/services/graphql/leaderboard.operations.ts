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
    }
  }
`;
