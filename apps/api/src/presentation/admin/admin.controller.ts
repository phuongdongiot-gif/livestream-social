import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Response } from 'express';
import { LiveHoursPeriod, Platform, UserRole } from 'shared';
import { AdminService } from '../../application/admin/admin.service';
import { LiveHoursAnalyticsService } from '../../application/admin/live-hours-analytics.service';
import { getVietnamDateKey } from '../../domain/timezone.util';
import { AuthenticatedUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AdminCreateUserDto,
  AdminResetPasswordDto,
  AdminReviewDto,
  AdminSubmissionsQueryDto,
  AdminUpdateUserDto,
  BulkDeleteSubmissionsDto,
  UpdateContestConfigDto,
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly liveHoursAnalytics: LiveHoursAnalyticsService,
  ) {}

  @Get('overview')
  @ApiOperation({ summary: 'Tổng quan 4 KPI và biểu đồ 14 ngày gần nhất' })
  getOverview() {
    return this.adminService.getOverview();
  }

  @Get('analytics/live-hours')
  @ApiOperation({
    summary:
      'Thống kê tổng số giờ LIVE của từng người dùng theo Ngày, Khung giờ (00h–23h) và Tuần (T2–CN, UTC+7)',
  })
  getLiveHoursAnalytics(
    @Query('period') period?: LiveHoursPeriod,
    @Query('date') date?: string,
    @Query('platform') platform?: Platform,
    @Query('includePending') includePending?: string,
    @Query('search') search?: string,
  ) {
    return this.liveHoursAnalytics.getLiveHoursReport({
      period,
      date,
      platform:
        platform === Platform.TIKTOK || platform === Platform.FACEBOOK
          ? platform
          : undefined,
      includePending: includePending !== 'false',
      search,
    });
  }

  @Get('submissions')
  @ApiOperation({ summary: 'Danh sách bài nộp có bộ lọc và phân trang' })
  getSubmissions(@Query() query: AdminSubmissionsQueryDto) {
    return this.adminService.getSubmissions(query);
  }

  @Get('submissions/export')
  @ApiOperation({
    summary:
      'Xuất danh sách bài nộp ra file Excel (.xlsx có giao diện bảng đẹp + 2 sheet) hoặc CSV UTF-8 BOM',
  })
  async exportSubmissions(
    @Query() query: AdminSubmissionsQueryDto,
    @Res() res: Response,
  ) {
    const today = getVietnamDateKey(new Date());

    if (query.format === 'xlsx') {
      const buffer = await this.adminService.exportSubmissionsXlsx(query);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="bao-cao-livestream-${today}.xlsx"`,
      );
      res.send(buffer);
      return;
    }

    const csv = await this.adminService.exportSubmissionsCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="livestream-submissions-${today}.csv"`,
    );
    res.send(csv);
  }

  @Post('submissions/bulk-delete')
  @ApiOperation({ summary: 'Xóa hàng loạt bài nộp đã chọn và tự động đồng bộ Bảng xếp hạng' })
  bulkDeleteSubmissions(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: BulkDeleteSubmissionsDto,
  ) {
    return this.adminService.deleteSubmissions(dto.ids, admin.id);
  }

  @Get('submissions/:id')
  @ApiOperation({ summary: 'Chi tiết một bài nộp kèm lịch sử AuditLog' })
  getSubmissionById(@Param('id') id: string) {
    return this.adminService.getSubmissionById(id);
  }

  @Get('submissions/:id/verify-link')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Kiểm tra nhanh link LIVE (tên miền, khớp nền tảng, trích xuất kênh & xem trước oEmbed công khai miễn phí)',
  })
  verifySubmissionLink(@Param('id') id: string) {
    return this.adminService.verifySubmissionLink(id);
  }

  @Post('submissions/:id/analyze-ai')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Chạy AI Vision đọc số liệu riêng cho 01 bài nộp cụ thể (hoạt động ngay cả khi AI toàn hệ thống đang tạm dừng)',
  })
  analyzeSubmissionWithAi(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Headers('x-mock-ai-scenario') mockScenario?: string,
  ) {
    return this.adminService.analyzeSubmissionWithAi(id, admin.id, mockScenario);
  }

  @Patch('submissions/:id/review')
  @ApiOperation({ summary: 'Admin duyệt hoặc từ chối bài nộp, cho phép sửa số liệu và tự ghi AuditLog' })
  reviewSubmission(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminReviewDto,
  ) {
    return this.adminService.reviewSubmission(id, admin.id, dto);
  }

  @Get('users')
  @ApiOperation({
    summary: 'Danh sách tài khoản (thí sinh & quản trị) có lọc theo vai trò & tìm kiếm',
  })
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
  ) {
    const normalizedRole =
      role === UserRole.ADMIN || role === UserRole.CONTESTANT
        ? (role as UserRole)
        : undefined;
    return this.adminService.listUsers(search, normalizedRole);
  }

  @Post('users')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admin tạo mới tài khoản thí sinh hoặc quản trị viên',
  })
  createUser(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminCreateUserDto,
  ) {
    return this.adminService.createUser(dto, admin.id);
  }

  @Patch('users/:id')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admin cập nhật thông tin, mã nhân viên hoặc vai trò của tài khoản',
  })
  updateUser(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminService.updateUser(id, dto, admin.id);
  }

  @Delete('users/:id')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admin xóa tài khoản cùng dữ liệu bài nộp liên quan (chống tự xóa & chống xóa Admin cuối cùng)',
  })
  deleteUser(
    @Param('id') id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.adminService.deleteUser(id, admin.id);
  }

  @Patch('users/:id/reset-password')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Admin đặt lại mật khẩu mới cho tài khoản người chơi / nhân sự',
  })
  resetUserPassword(
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
  ) {
    return this.adminService.resetUserPassword(id, dto);
  }

  @Get('config')
  @ApiOperation({ summary: 'Xem cấu hình thể lệ cuộc thi hiện tại' })
  getConfig() {
    return this.adminService.getConfig();
  }

  @Patch('config')
  @ApiOperation({ summary: 'Cập nhật cấu hình thể lệ cuộc thi' })
  updateConfig(@Body() dto: UpdateContestConfigDto) {
    return this.adminService.updateConfig(dto);
  }
}
