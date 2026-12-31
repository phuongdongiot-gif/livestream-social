import { AUDIT_LOG_FIELDS, SUBMISSION_CORE_FIELDS } from './fragments';

export const ADMIN_OVERVIEW_QUERY = /* GraphQL */ `
  query AdminOverview {
    adminOverview {
      totalSubmissions
      totalViews
      needsReviewCount
      approvalRate
      approvedCount
      rejectedCount
      rewardPerSessionVnd
      totalPrizePoolVnd
      estimatedDisbursedVnd
      remainingPrizePoolVnd
      dailyChart {
        date
        total
        approved
        needsReview
        rejected
      }
    }
  }
`;

export const ADMIN_SUBMISSIONS_QUERY = /* GraphQL */ `
  ${SUBMISSION_CORE_FIELDS}
  ${AUDIT_LOG_FIELDS}
  query AdminSubmissions($filter: AdminSubmissionsFilterGqlInput) {
    adminSubmissions(filter: $filter) {
      total
      page
      pageSize
      totalPages
      items {
        ...SubmissionCoreFields
        auditLogs {
          ...AuditLogFields
        }
      }
    }
  }
`;

export const ADMIN_SUBMISSION_DETAIL_QUERY = /* GraphQL */ `
  ${SUBMISSION_CORE_FIELDS}
  ${AUDIT_LOG_FIELDS}
  query AdminSubmission($id: String!) {
    adminSubmission(id: $id) {
      ...SubmissionCoreFields
      auditLogs {
        ...AuditLogFields
      }
    }
  }
`;

export const REVIEW_SUBMISSION_MUTATION = /* GraphQL */ `
  ${SUBMISSION_CORE_FIELDS}
  ${AUDIT_LOG_FIELDS}
  mutation ReviewSubmission($id: String!, $input: AdminReviewGqlInput!) {
    reviewSubmission(id: $id, input: $input) {
      ...SubmissionCoreFields
      auditLogs {
        ...AuditLogFields
      }
    }
  }
`;

export const CONTEST_CONFIG_QUERY = /* GraphQL */ `
  query ContestConfig {
    contestConfig {
      id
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
      updatedAt
    }
  }
`;

export const UPDATE_CONTEST_CONFIG_MUTATION = /* GraphQL */ `
  mutation UpdateContestConfig($input: UpdateContestConfigGqlInput!) {
    updateContestConfig(input: $input) {
      id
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
      updatedAt
    }
  }
`;

export const DELETE_SUBMISSIONS_MUTATION = /* GraphQL */ `
  mutation DeleteSubmissions($ids: [String!]!) {
    deleteSubmissions(ids: $ids) {
      deletedCount
      deletedIds
    }
  }
`;
