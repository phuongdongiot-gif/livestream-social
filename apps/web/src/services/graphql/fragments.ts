export const USER_PROFILE_FIELDS = /* GraphQL */ `
  fragment UserProfileFields on UserProfileModel {
    id
    phone
    fullName
    employeeCode
    role
    createdAt
  }
`;

export const AUDIT_LOG_FIELDS = /* GraphQL */ `
  fragment AuditLogFields on AuditLogModel {
    id
    submissionId
    actorId
    actorName
    action
    oldStatus
    newStatus
    note
    createdAt
  }
`;

export const SUBMISSION_CORE_FIELDS = /* GraphQL */ `
  fragment SubmissionCoreFields on SubmissionModel {
    id
    userId
    user {
      id
      fullName
      phone
      employeeCode
    }
    platform
    channelUrl
    sessionSlot
    linkSubmittedAt
    proofSubmittedAt
    inLiveImageUrl
    summaryImageUrl
    summaryImagePhash
    aiExtractedData {
      platform_detected
      duration_minutes
      views_count
      interactions_count
      live_ended_at_iso
      has_project_branding
      tampering_suspicion_score
      confidence_score
      notes
    }
    aiConfidence
    tamperingScore
    hasProjectBranding
    durationMinutes
    viewsCount
    interactionsCount
    liveEndedAt
    submittedAt
    status
    rejectionReason
    reviewedById
    reviewedBy {
      id
      fullName
    }
    reviewedAt
  }
`;
