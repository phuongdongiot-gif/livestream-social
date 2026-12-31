import { SUBMISSION_CORE_FIELDS } from './fragments';

export const MY_SUBMISSIONS_QUERY = /* GraphQL */ `
  ${SUBMISSION_CORE_FIELDS}
  query MySubmissions($status: SubmissionStatus) {
    mySubmissions(status: $status) {
      todayCount
      maxPerDay
      completedStepsToday
      totalStepsPerDay
      projectKeywords
      manualReviewAll
      todaySessions {
        ...SubmissionCoreFields
      }
      items {
        ...SubmissionCoreFields
      }
    }
  }
`;

export const REGISTER_LIVE_LINK_MUTATION = /* GraphQL */ `
  ${SUBMISSION_CORE_FIELDS}
  mutation RegisterLiveLink($input: RegisterLiveLinkInput!) {
    registerLiveLink(input: $input) {
      ...SubmissionCoreFields
    }
  }
`;
