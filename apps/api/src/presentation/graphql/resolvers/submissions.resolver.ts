import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import { SubmissionStatus } from 'shared';
import { SubmissionsService } from '../../../application/submissions/submissions.service';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../auth/current-user.decorator';
import { GqlThrottlerGuard } from '../../auth/gql-throttler.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import {
  MySubmissionsModel,
  RegisterLiveLinkInput,
  SubmissionModel,
} from '../graphql.types';

@Resolver()
export class SubmissionsResolver {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Query(() => MySubmissionsModel)
  @UseGuards(JwtAuthGuard)
  mySubmissions(
    @CurrentUser() user: AuthenticatedUser,
    @Args('status', { type: () => SubmissionStatus, nullable: true })
    status?: SubmissionStatus,
  ) {
    return this.submissionsService.getMySubmissions(user.id, status);
  }

  @Mutation(() => SubmissionModel)
  @UseGuards(JwtAuthGuard, GqlThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  registerLiveLink(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: RegisterLiveLinkInput,
  ) {
    return this.submissionsService.registerLiveLink({
      userId: user.id,
      platform: input.platform,
      channelUrl: input.channelUrl,
      sessionSlot: input.sessionSlot,
    });
  }
}
