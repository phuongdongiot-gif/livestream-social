import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SubmissionStatus } from 'shared';
import {
  ContestConfigUpdatedEvent,
  DOMAIN_EVENTS,
  SubmissionEvaluatedEvent,
  SubmissionReviewedEvent,
  SubmissionsDeletedEvent,
  UserRegisteredEvent,
} from '../../domain/events/domain-events';
import { LeaderboardCacheService } from '../leaderboard/leaderboard-cache.service';

@Injectable()
export class DomainEventsListener {
  private readonly logger = new Logger(DomainEventsListener.name);

  constructor(private readonly leaderboardCache: LeaderboardCacheService) {}

  @OnEvent(DOMAIN_EVENTS.USER_REGISTERED)
  handleUserRegistered(event: UserRegisteredEvent): void {
    this.logger.log(
      `[Event:${DOMAIN_EVENTS.USER_REGISTERED}] Contestant registered: ${event.fullName} (${event.phone})`,
    );
  }

  @OnEvent(DOMAIN_EVENTS.SUBMISSION_EVALUATED)
  async handleSubmissionEvaluated(event: SubmissionEvaluatedEvent): Promise<void> {
    if (event.status === SubmissionStatus.APPROVED) {
      await this.leaderboardCache.invalidateAll();
    }

    if (event.isDuplicatePhash || event.tamperingScore > 0.6) {
      this.logger.warn(
        `[AntiFraudAlert:${event.submissionId}] rule=${event.ruleTriggered} dup=${event.isDuplicatePhash} tampering=${event.tamperingScore.toFixed(2)} confidence=${event.aiConfidence.toFixed(2)}`,
      );
    } else {
      this.logger.log(
        `[Event:${DOMAIN_EVENTS.SUBMISSION_EVALUATED}] submission=${event.submissionId} status=${event.status} rule=${event.ruleTriggered}`,
      );
    }
  }

  @OnEvent(DOMAIN_EVENTS.SUBMISSION_REVIEWED)
  async handleSubmissionReviewed(event: SubmissionReviewedEvent): Promise<void> {
    await this.leaderboardCache.invalidateAll();
    this.logger.log(
      `[Event:${DOMAIN_EVENTS.SUBMISSION_REVIEWED}] submission=${event.submissionId} ${event.oldStatus} -> ${event.newStatus} by admin=${event.adminId}`,
    );
  }

  @OnEvent(DOMAIN_EVENTS.SUBMISSIONS_DELETED)
  async handleSubmissionsDeleted(event: SubmissionsDeletedEvent): Promise<void> {
    await this.leaderboardCache.invalidateAll();
    this.logger.log(
      `[Event:${DOMAIN_EVENTS.SUBMISSIONS_DELETED}] deletedCount=${event.deletedCount} by admin=${event.adminId}`,
    );
  }

  @OnEvent(DOMAIN_EVENTS.CONTEST_CONFIG_UPDATED)
  handleContestConfigUpdated(event: ContestConfigUpdatedEvent): void {
    this.logger.log(
      `[Event:${DOMAIN_EVENTS.CONTEST_CONFIG_UPDATED}] maxSessions=${event.maxSessionsPerDay} minDuration=${event.minDurationMinutes}m window=${event.submitWindowHours}h keywords=${event.projectKeywords.length}`,
    );
  }
}
