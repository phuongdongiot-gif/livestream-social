import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { MAX_UPLOAD_FILE_SIZE_BYTES, SubmissionStatus } from 'shared';
import {
  SubmissionsService,
  UploadedMulterFile,
} from '../../application/submissions/submissions.service';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { GqlThrottlerGuard } from '../auth/gql-throttler.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateSubmissionDto,
  RegisterLiveLinkDto,
  SubmitProofDto,
} from './dto/create-submission.dto';

@ApiTags('Submissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Post()
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Nộp 02 ảnh minh chứng phiên LIVE và chấm điểm tự động bằng AI' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'inLiveImage', maxCount: 1 },
        { name: 'summaryImage', maxCount: 1 },
      ],
      {
        limits: {
          fileSize: MAX_UPLOAD_FILE_SIZE_BYTES + 1024 * 1024, // allow handler to return crisp Vietnamese 400 error if > 5MB
        },
      },
    ),
  )
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSubmissionDto,
    @UploadedFiles()
    files: {
      inLiveImage?: UploadedMulterFile[];
      summaryImage?: UploadedMulterFile[];
    },
    @Headers('x-mock-ai-scenario') mockScenario?: string,
  ) {
    if (!files || !files.inLiveImage?.[0] || !files.summaryImage?.[0]) {
      throw new BadRequestException(
        'Vui lòng tải lên đầy đủ 02 ảnh: Ảnh đang LIVE và Ảnh báo cáo tổng kết',
      );
    }

    return this.submissionsService.createSubmission({
      userId: user.id,
      platform: dto.platform,
      channelUrl: dto.channelUrl,
      inLiveImage: files.inLiveImage[0],
      summaryImage: files.summaryImage[0],
      mockScenario,
    });
  }

  @Post('link')
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Bước 1: Nộp link phiên LIVE trước/trong khi phát (tạo hoặc cập nhật phiên chờ minh chứng)',
  })
  async registerLink(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterLiveLinkDto,
  ) {
    return this.submissionsService.registerLiveLink({
      userId: user.id,
      platform: dto.platform,
      channelUrl: dto.channelUrl,
      sessionSlot: dto.sessionSlot,
    });
  }

  @Post(':id/proof')
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Bước 2: Nộp 02 ảnh minh chứng sau khi kết thúc phiên LIVE đã đăng ký link',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'inLiveImage', maxCount: 1 },
        { name: 'summaryImage', maxCount: 1 },
      ],
      {
        limits: {
          fileSize: MAX_UPLOAD_FILE_SIZE_BYTES + 1024 * 1024,
        },
      },
    ),
  )
  async submitProof(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') submissionId: string,
    @Body() dto: SubmitProofDto,
    @UploadedFiles()
    files: {
      inLiveImage?: UploadedMulterFile[];
      summaryImage?: UploadedMulterFile[];
    },
    @Headers('x-mock-ai-scenario') mockScenario?: string,
  ) {
    if (!files || !files.inLiveImage?.[0] || !files.summaryImage?.[0]) {
      throw new BadRequestException(
        'Vui lòng tải lên đầy đủ 02 ảnh: Ảnh đang LIVE và Ảnh báo cáo tổng kết',
      );
    }

    return this.submissionsService.submitProofForSession({
      userId: user.id,
      submissionId,
      platform: dto.platform,
      channelUrl: dto.channelUrl,
      inLiveImage: files.inLiveImage[0],
      summaryImage: files.summaryImage[0],
      mockScenario,
    });
  }

  @Get('me')
  @ApiOperation({ summary: 'Xem lịch sử nộp bài và số phiên đã nộp trong ngày của tôi' })
  @ApiQuery({ name: 'status', required: false, enum: SubmissionStatus })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: SubmissionStatus,
  ) {
    return this.submissionsService.getMySubmissions(user.id, status);
  }
}
