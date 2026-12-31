import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { LeaderboardSortBy, Platform } from 'shared';
import { ContestConfigService } from '../../application/config/contest-config.service';
import {
  LeaderboardPeriod,
  LeaderboardService,
} from '../../application/leaderboard/leaderboard.service';

@ApiTags('Leaderboard')
@Controller('leaderboard')
export class LeaderboardController {
  constructor(
    private readonly leaderboardService: LeaderboardService,
    private readonly configService: ContestConfigService,
  ) {}

  @Get('config')
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30')
  @ApiOperation({
    summary:
      'Lấy cấu hình công khai của cuộc thi (giải thưởng, #hashtag, thời gian thi)',
  })
  getPublicConfig() {
    return this.configService.getPublicConfig();
  }

  @Get()
  @Header('Cache-Control', 'public, max-age=15, stale-while-revalidate=30')
  @ApiOperation({
    summary:
      'Bảng xếp hạng người chơi theo Tổng điểm, Giải Thời lượng hoặc Giải Số lượng (hỗ trợ lọc ngày/tuần/tất cả & nền tảng)',
  })
  @ApiQuery({ name: 'period', required: false, enum: ['day', 'week', 'all'] })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'platform', required: false, enum: Platform })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: ['score', 'duration', 'sessions'],
  })
  getLeaderboard(
    @Query('period') period?: string,
    @Query('search') search?: string,
    @Query('platform') platform?: string,
    @Query('sortBy') sortBy?: string,
  ) {
    const normalizedPeriod: LeaderboardPeriod =
      period === 'day' || period === 'week' || period === 'all' ? period : 'all';
    const normalizedPlatform =
      platform === Platform.FACEBOOK || platform === Platform.TIKTOK
        ? platform
        : undefined;
    const normalizedSortBy: LeaderboardSortBy =
      sortBy === 'duration' || sortBy === 'sessions' || sortBy === 'score'
        ? sortBy
        : 'score';
    return this.leaderboardService.getLeaderboard(
      normalizedPeriod,
      search,
      normalizedPlatform,
      normalizedSortBy,
    );
  }
}
