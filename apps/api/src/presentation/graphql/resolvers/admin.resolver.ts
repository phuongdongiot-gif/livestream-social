import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UserRole } from 'shared';
import { AdminService } from '../../../application/admin/admin.service';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../auth/current-user.decorator';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import {
  AdminOverviewModel,
  AdminReviewGqlInput,
  AdminSubmissionsFilterGqlInput,
  ContestConfigModel,
  DeleteSubmissionsResultModel,
  PaginatedSubmissionsModel,
  SubmissionModel,
  UpdateContestConfigGqlInput,
} from '../graphql.types';

@Resolver()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminResolver {
  constructor(private readonly adminService: AdminService) {}

  @Query(() => AdminOverviewModel)
  adminOverview() {
    return this.adminService.getOverview();
  }

  @Query(() => PaginatedSubmissionsModel)
  adminSubmissions(
    @Args('filter', {
      type: () => AdminSubmissionsFilterGqlInput,
      nullable: true,
    })
    filter?: AdminSubmissionsFilterGqlInput,
  ) {
    return this.adminService.getSubmissions(filter ?? {});
  }

  @Query(() => SubmissionModel)
  adminSubmission(@Args('id') id: string) {
    return this.adminService.getSubmissionById(id);
  }

  @Mutation(() => SubmissionModel)
  reviewSubmission(
    @Args('id') id: string,
    @Args('input') input: AdminReviewGqlInput,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.adminService.reviewSubmission(id, admin.id, input);
  }

  @Mutation(() => DeleteSubmissionsResultModel)
  deleteSubmissions(
    @Args('ids', { type: () => [String] }) ids: string[],
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.adminService.deleteSubmissions(ids, admin.id);
  }

  @Query(() => ContestConfigModel)
  contestConfig() {
    return this.adminService.getConfig();
  }

  @Mutation(() => ContestConfigModel)
  updateContestConfig(@Args('input') input: UpdateContestConfigGqlInput) {
    return this.adminService.updateConfig(input);
  }
}
