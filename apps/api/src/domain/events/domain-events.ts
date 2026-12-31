import { SubmissionStatus } from 'shared';

export const DOMAIN_EVENTS = {
  USER_REGISTERED: 'user.registered',
  SUBMISSION_EVALUATED: 'submission.evaluated',
  SUBMISSION_REVIEWED: 'submission.reviewed',
  SUBMISSIONS_DELETED: 'submissions.deleted',
  CONTEST_CONFIG_UPDATED: 'contest.config.updated',
} as const;

export type DomainEventName = (typeof DOMAIN_EVENTS)[keyof typeof DOMAIN_EVENTS];

export class UserRegisteredEvent {
  constructor(
    public readonly userId: string,
    public readonly phone: string,
    public readonly fullName: string,
    public readonly occurredAt = new Date(),
  ) {}
}

export class SubmissionEvaluatedEvent {
  constructor(
    public readonly submissionId: string,
    public readonly userId: string,
    public readonly status: SubmissionStatus,
    public readonly ruleTriggered: string,
    public readonly isDuplicatePhash: boolean,
    public readonly tamperingScore: number,
    public readonly aiConfidence: number,
    public readonly occurredAt = new Date(),
  ) {}
}

export class SubmissionReviewedEvent {
  constructor(
    public readonly submissionId: string,
    public readonly adminId: string,
    public readonly oldStatus: SubmissionStatus,
    public readonly newStatus: SubmissionStatus,
    public readonly changes: Record<string, unknown>,
    public readonly occurredAt = new Date(),
  ) {}
}

export class SubmissionsDeletedEvent {
  constructor(
    public readonly deletedIds: string[],
    public readonly deletedCount: number,
    public readonly adminId: string,
    public readonly occurredAt = new Date(),
  ) {}
}

export class ContestConfigUpdatedEvent {
  constructor(
    public readonly maxSessionsPerDay: number,
    public readonly minDurationMinutes: number,
    public readonly submitWindowHours: number,
    public readonly projectKeywords: string[],
    public readonly occurredAt = new Date(),
  ) {}
}
