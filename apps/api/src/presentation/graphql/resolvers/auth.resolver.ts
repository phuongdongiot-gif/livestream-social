import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../../../application/auth/auth.service';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../auth/current-user.decorator';
import { GqlThrottlerGuard } from '../../auth/gql-throttler.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import {
  AuthPayloadModel,
  LoginGqlInput,
  RegisterGqlInput,
  UserProfileModel,
} from '../graphql.types';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthPayloadModel)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  register(@Args('input') input: RegisterGqlInput) {
    return this.authService.register(input);
  }

  @Mutation(() => AuthPayloadModel)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  login(@Args('input') input: LoginGqlInput) {
    return this.authService.login(input);
  }

  @Query(() => UserProfileModel)
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.id);
  }
}
