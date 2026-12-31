import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class LeaderboardEntryModel {
  @Field(() => Int)
  rank: number;

  @Field()
  userId: string;

  @Field()
  fullName: string;

  @Field(() => String, { nullable: true })
  employeeCode: string | null;

  @Field(() => Int)
  approvedSessions: number;

  @Field(() => Int)
  totalViews: number;

  @Field(() => Int)
  totalInteractions: number;

  @Field(() => Int)
  totalDurationMinutes: number;

  @Field(() => Int)
  score: number;

  @Field(() => Float, { nullable: true })
  estimatedRewardVnd?: number;
}
