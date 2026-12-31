import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { configureApp } from '../src/main';

/**
 * Generates a unique synthetic 64x64 PNG image whose visual pattern varies dramatically by seed,
 * guaranteeing distinct 64-bit dHashes across different seeds.
 */
async function createUniquePng(seed: number): Promise<Buffer> {
  const width = 64;
  const height = 64;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      // Distinct 2D frequency/phase pattern per seed
      const blockX = Math.floor(x / 8);
      const blockY = Math.floor(y / 8);
      const hashBit = ((blockX * 31 + blockY * 17 + seed * 97) ^ (seed * 13 + blockX * blockY)) % 7;
      const lum = hashBit < 3 ? 235 : 25;
      raw[idx] = lum;
      raw[idx + 1] = (lum + seed * 19) % 256;
      raw[idx + 2] = (255 - lum + seed * 7) % 256;
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

describe('Livestream Contest API Integration (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  const uniqueSuffix = String(Date.now()).slice(-6);
  const testPhone = `098${uniqueSuffix}1`;
  let contestantToken = '';
  let contestantId = '';
  let adminToken = '';
  let needsReviewSubmissionId = '';
  let savedSummaryBufferForDupTest: Buffer;
  let originalManualReviewAll = true;
  const e2eStartedAt = new Date();

  beforeAll(async () => {
    process.env.MOCK_AI = 'true';
    process.env.STORAGE_DRIVER = 'local';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    await configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    const existingCfg = await prisma.contestConfig.findUnique({
      where: { id: 'default' },
    });
    originalManualReviewAll = existingCfg?.manualReviewAll ?? true;
    // Temporarily disable manualReviewAll for strict auto-grading test suite; restored in afterAll
    await prisma.contestConfig.upsert({
      where: { id: 'default' },
      update: { manualReviewAll: false },
      create: {
        id: 'default',
        maxSessionsPerDay: 3,
        minDurationMinutes: 90,
        submitWindowHours: 24,
        manualReviewAll: false,
        projectKeywords: ['DuAnMau', 'LiveContest'],
      },
    });
  });

  afterAll(async () => {
    // Cleanup test user and its submissions/audit logs so DB stays clean
    if (contestantId) {
      await prisma.user.deleteMany({ where: { id: contestantId } });
    }
    await prisma.contestConfig.updateMany({
      where: { id: 'default' },
      data: { manualReviewAll: originalManualReviewAll },
    });
    // Remove synthetic E2E monitoring logs so real production logs stay clean
    await Promise.all([
      prisma.apiRequestLog.deleteMany({
        where: { createdAt: { gte: e2eStartedAt } },
      }),
      prisma.aiUsageLog.deleteMany({
        where: { createdAt: { gte: e2eStartedAt } },
      }),
    ]);
    await app.close();
  });

  it('GET /api/health returns 200 OK', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.mockAi).toBe(true);
  });

  it('POST /api/auth/register creates a contestant and returns JWT', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        phone: testPhone,
        fullName: `Thí Sinh E2E ${uniqueSuffix}`,
        employeeCode: `E2E-${uniqueSuffix}`,
        password: 'Password@123',
      })
      .expect(201);

    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.role).toBe('CONTESTANT');
    contestantToken = res.body.accessToken;
    contestantId = res.body.user.id;
  });

  it('POST /api/auth/login authenticates seeded Admin account', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        phone: '0900000000',
        password: 'Admin@123',
      })
      .expect(200);

    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.role).toBe('ADMIN');
    adminToken = res.body.accessToken;
  });

  it('RBAC: normal contestant calling /api/admin/* receives 403 Forbidden', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/config')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/submissions/export')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);
  });

  it('POST /api/submissions rejects missing images with 400', async () => {
    const inLiveBuf = await createUniquePng(101);
    await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .field('platform', 'TIKTOK')
      .field('channelUrl', 'https://www.tiktok.com/@e2e/live')
      .attach('inLiveImage', inLiveBuf, 'inlive.png')
      .expect(400);
  });

  it('POST /api/submissions with valid scenario auto-approves submission #1', async () => {
    const inLiveBuf = await createUniquePng(201);
    savedSummaryBufferForDupTest = await createUniquePng(202);

    const res = await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .set('x-mock-ai-scenario', 'valid')
      .field('platform', 'TIKTOK')
      .field('channelUrl', 'https://www.tiktok.com/@e2e/live-1')
      .attach('inLiveImage', inLiveBuf, 'inlive.png')
      .attach('summaryImage', savedSummaryBufferForDupTest, 'summary.png')
      .expect(201);

    expect(res.body.status).toBe('APPROVED');
    expect(res.body.durationMinutes).toBe(125);
    expect(res.body.viewsCount).toBe(14850);
    expect(res.body.todayCount).toBe(1);
    expect(res.body.maxPerDay).toBe(3);
  });

  it('POST /api/submissions with identical summaryImage rejects via pHash anti-duplicate', async () => {
    const inLiveBuf = await createUniquePng(203);

    const res = await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .set('x-mock-ai-scenario', 'valid')
      .field('platform', 'FACEBOOK')
      .field('channelUrl', 'https://www.facebook.com/e2e/live-dup')
      .attach('inLiveImage', inLiveBuf, 'inlive.png')
      .attach('summaryImage', savedSummaryBufferForDupTest, 'summary-dup.png')
      .expect(201);

    expect(res.body.status).toBe('REJECTED');
    expect(res.body.rejectionReason).toContain('đã được sử dụng');
  });

  it('POST /api/submissions with low_confidence marks NEEDS_REVIEW (session #2 today)', async () => {
    const inLiveBuf = await createUniquePng(301);
    const summaryBuf = await createUniquePng(302);

    const res = await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .set('x-mock-ai-scenario', 'low_confidence')
      .field('platform', 'FACEBOOK')
      .field('channelUrl', 'https://www.facebook.com/e2e/live-2')
      .attach('inLiveImage', inLiveBuf, 'inlive.png')
      .attach('summaryImage', summaryBuf, 'summary.png')
      .expect(201);

    expect(res.body.status).toBe('NEEDS_REVIEW');
    expect(res.body.todayCount).toBe(2);
    needsReviewSubmissionId = res.body.id;
  });

  it('POST /api/submissions with short_duration rejects and does not consume daily quota', async () => {
    const inLiveBuf = await createUniquePng(401);
    const summaryBuf = await createUniquePng(402);

    const res = await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .set('x-mock-ai-scenario', 'short_duration')
      .field('platform', 'TIKTOK')
      .field('channelUrl', 'https://www.tiktok.com/@e2e/live-short')
      .attach('inLiveImage', inLiveBuf, 'inlive.png')
      .attach('summaryImage', summaryBuf, 'summary.png')
      .expect(201);

    expect(res.body.status).toBe('REJECTED');
    expect(res.body.rejectionReason).toContain('90 phút');
    expect(res.body.todayCount).toBe(2);
  });

  it('GET /api/submissions/me returns user history and todayCount=2', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/submissions/me')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(200);

    expect(res.body.todayCount).toBe(2);
    expect(res.body.maxPerDay).toBe(3);
    expect(res.body.items.length).toBeGreaterThanOrEqual(4);
  });

  it('GET /api/leaderboard returns approved contestant stats', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/leaderboard?period=day&search=${encodeURIComponent(uniqueSuffix)}`)
      .expect(200);

    expect(res.body.length).toBe(1);
    expect(res.body[0].userId).toBe(contestantId);
    expect(res.body[0].approvedSessions).toBe(1);
    expect(res.body[0].totalViews).toBe(14850);
  });

  it('Admin overview, submissions filter, review (+AuditLog +Leaderboard update), CSV BOM export, and config', async () => {
    // 1. Overview
    const overviewRes = await request(app.getHttpServer())
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(typeof overviewRes.body.totalSubmissions).toBe('number');
    expect(overviewRes.body.dailyChart).toHaveLength(14);

    // 2. Filtered submissions
    const listRes = await request(app.getHttpServer())
      .get('/api/admin/submissions?status=NEEDS_REVIEW')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      listRes.body.items.some((i: { id: string }) => i.id === needsReviewSubmissionId),
    ).toBe(true);

    // 3. Review & edit viewsCount -> APPROVED
    const reviewRes = await request(app.getHttpServer())
      .patch(`/api/admin/submissions/${needsReviewSubmissionId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        viewsCount: 25000,
        note: 'Đã kiểm tra ảnh gốc và cập nhật đúng số lượt xem',
      })
      .expect(200);

    expect(reviewRes.body.status).toBe('APPROVED');
    expect(reviewRes.body.viewsCount).toBe(25000);
    expect(reviewRes.body.auditLogs.length).toBeGreaterThanOrEqual(2);
    expect(reviewRes.body.auditLogs[0].action).toBe('ADMIN_APPROVED');

    // Verify Leaderboard reflects updated views (14850 + 25000 = 39850)
    const lbRes = await request(app.getHttpServer())
      .get(`/api/leaderboard?period=day&search=${encodeURIComponent(uniqueSuffix)}`)
      .expect(200);
    expect(lbRes.body[0].approvedSessions).toBe(2);
    expect(lbRes.body[0].totalViews).toBe(39850);

    // 4. CSV Export with UTF-8 BOM
    const csvRes = await request(app.getHttpServer())
      .get('/api/admin/submissions/export')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text.charCodeAt(0)).toBe(0xfeff); // UTF-8 BOM
    expect(csvRes.text).toContain('Họ tên người chơi');

    // 5. GET & PATCH Config (also verify manualReviewAll toggle + restore)
    const cfgRes = await request(app.getHttpServer())
      .get('/api/admin/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(cfgRes.body.maxSessionsPerDay).toBe(3);
    expect(typeof cfgRes.body.manualReviewAll).toBe('boolean');

    const patchRes = await request(app.getHttpServer())
      .patch('/api/admin/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        maxSessionsPerDay: cfgRes.body.maxSessionsPerDay,
        minDurationMinutes: cfgRes.body.minDurationMinutes,
        submitWindowHours: cfgRes.body.submitWindowHours,
        manualReviewAll: true,
        projectKeywords: cfgRes.body.projectKeywords,
      })
      .expect(200);
    expect(patchRes.body.minDurationMinutes).toBe(90);
    expect(patchRes.body.manualReviewAll).toBe(true);

    // 6. Verify manualReviewAll=true routes even short_duration to NEEDS_REVIEW without rejectionReason
    const manualInLive = await createUniquePng(501);
    const manualSummary = await createUniquePng(502);
    const manualRes = await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .set('x-mock-ai-scenario', 'short_duration')
      .field('platform', 'TIKTOK')
      .field('channelUrl', 'https://www.tiktok.com/@e2e/manual-review')
      .attach('inLiveImage', manualInLive, 'inlive.png')
      .attach('summaryImage', manualSummary, 'summary.png')
      .expect(201);

    expect(manualRes.body.status).toBe('NEEDS_REVIEW');
    expect(manualRes.body.rejectionReason).toBeNull();
  });

  it('GraphQL API: queries, mutations, Event-Driven leaderboard sync, and RBAC enforcement', async () => {
    // 1. Public leaderboard query via GraphQL
    const lbGql = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `query($search: String) { leaderboard(period: "day", search: $search) { userId approvedSessions totalViews } }`,
        variables: { search: uniqueSuffix },
      })
      .expect(200);

    expect(lbGql.body.errors).toBeUndefined();
    expect(lbGql.body.data.leaderboard[0].userId).toBe(contestantId);
    expect(lbGql.body.data.leaderboard[0].totalViews).toBe(39850);

    // 2. Authenticated contestant query: me & mySubmissions (with projectKeywords + manualReviewAll)
    const meGql = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${contestantToken}`)
      .send({
        query: `query { me { id role } mySubmissions { todayCount maxPerDay manualReviewAll projectKeywords } }`,
      })
      .expect(200);

    expect(meGql.body.errors).toBeUndefined();
    expect(meGql.body.data.me.id).toBe(contestantId);
    expect(meGql.body.data.mySubmissions.todayCount).toBe(3);
    expect(meGql.body.data.mySubmissions.manualReviewAll).toBe(true);
    expect(Array.isArray(meGql.body.data.mySubmissions.projectKeywords)).toBe(true);

    // 3. RBAC: contestant calling adminOverview via GraphQL receives Forbidden error
    const forbiddenGql = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${contestantToken}`)
      .send({
        query: `query { adminOverview { totalSubmissions } }`,
      })
      .expect(200);

    expect(forbiddenGql.body.errors).toBeDefined();
    expect(forbiddenGql.body.errors[0].message).toContain('không có quyền');

    // 4. Admin GraphQL query: adminOverview + contestConfig
    const adminGql = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        query: `query { adminOverview { totalSubmissions approvalRate dailyChart { date total } } contestConfig { maxSessionsPerDay minDurationMinutes } }`,
      })
      .expect(200);

    expect(adminGql.body.errors).toBeUndefined();
    expect(adminGql.body.data.adminOverview.dailyChart).toHaveLength(14);
    expect(adminGql.body.data.contestConfig.minDurationMinutes).toBe(90);
  });

  it('2-Step 6-Part Flow: B1 register link (LINK_SUBMITTED) -> B2 upload 2 proofs -> NEEDS_REVIEW', async () => {
    // Register a fresh contestant with 0/6 parts today
    const twoStepPhone = `097${uniqueSuffix}2`;
    const regRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        phone: twoStepPhone,
        fullName: `Thí Sinh 2-Bước ${uniqueSuffix}`,
        employeeCode: `2STEP-${uniqueSuffix}`,
        password: 'Password@123',
      })
      .expect(201);

    const token2 = regRes.body.accessToken as string;
    const userId2 = regRes.body.user.id as string;

    try {
      // Step 1 (B1): Register LIVE link for Phiên 1 via REST
      const linkRes = await request(app.getHttpServer())
        .post('/api/submissions/link')
        .set('Authorization', `Bearer ${token2}`)
        .send({
          platform: 'TIKTOK',
          channelUrl: 'https://www.tiktok.com/@twostep/live-slot1',
          sessionSlot: 1,
        })
        .expect(201);

      expect(linkRes.body.status).toBe('LINK_SUBMITTED');
      expect(linkRes.body.sessionSlot).toBe(1);
      expect(linkRes.body.inLiveImageUrl).toBeNull();
      expect(linkRes.body.summaryImageUrl).toBeNull();

      // Verify GraphQL mySubmissions reports 1/6 parts completed
      const progressAfterB1 = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${token2}`)
        .send({
          query: `query { mySubmissions { completedStepsToday totalStepsPerDay todayCount todaySessions { id sessionSlot status channelUrl } } }`,
        })
        .expect(200);

      expect(progressAfterB1.body.errors).toBeUndefined();
      expect(progressAfterB1.body.data.mySubmissions.completedStepsToday).toBe(1);
      expect(progressAfterB1.body.data.mySubmissions.totalStepsPerDay).toBe(6);
      expect(progressAfterB1.body.data.mySubmissions.todaySessions).toHaveLength(1);
      expect(progressAfterB1.body.data.mySubmissions.todaySessions[0].status).toBe('LINK_SUBMITTED');

      // Step 2 (B2): Upload 2 proof screenshots for Phiên 1
      const inLive2 = await createUniquePng(601);
      const summary2 = await createUniquePng(602);
      const proofRes = await request(app.getHttpServer())
        .post(`/api/submissions/${linkRes.body.id}/proof`)
        .set('Authorization', `Bearer ${token2}`)
        .set('x-mock-ai-scenario', 'valid')
        .attach('inLiveImage', inLive2, 'inlive2.png')
        .attach('summaryImage', summary2, 'summary2.png')
        .expect(201);

      expect(proofRes.body.id).toBe(linkRes.body.id);
      expect(proofRes.body.status).toBe('NEEDS_REVIEW');
      expect(proofRes.body.rejectionReason).toBeNull();
      expect(proofRes.body.inLiveImageUrl).toContain('/uploads/');
      expect(proofRes.body.summaryImageUrl).toContain('/uploads/');

      // Register Phiên 2 link via GraphQL registerLiveLink mutation -> 3/6 parts completed
      const gqlLinkRes = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${token2}`)
        .send({
          query: `mutation { registerLiveLink(input: { platform: FACEBOOK, channelUrl: "https://www.facebook.com/twostep/live2", sessionSlot: 2 }) { id status sessionSlot channelUrl } }`,
        })
        .expect(200);

      expect(gqlLinkRes.body.errors).toBeUndefined();
      expect(gqlLinkRes.body.data.registerLiveLink.status).toBe('LINK_SUBMITTED');
      expect(gqlLinkRes.body.data.registerLiveLink.sessionSlot).toBe(2);

      const progressAfterSlot2B1 = await request(app.getHttpServer())
        .post('/graphql')
        .set('Authorization', `Bearer ${token2}`)
        .send({
          query: `query { mySubmissions { completedStepsToday totalStepsPerDay todayCount } }`,
        })
        .expect(200);

      expect(progressAfterSlot2B1.body.data.mySubmissions.completedStepsToday).toBe(3);
      expect(progressAfterSlot2B1.body.data.mySubmissions.totalStepsPerDay).toBe(6);
      expect(progressAfterSlot2B1.body.data.mySubmissions.todayCount).toBe(1);
    } finally {
      await prisma.user.deleteMany({ where: { id: userId2 } });
    }
  });

  it('Admin Monitoring & Logs API: RBAC + AI usage & API traffic telemetry', async () => {
    // 1. Contestant is blocked with 403
    await request(app.getHttpServer())
      .get('/api/admin/monitoring/overview')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/analytics/live-hours?period=week')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    // 1b. Admin reads Live Hours Analytics (Day / Hour / Week breakdown)
    const hoursRes = await request(app.getHttpServer())
      .get('/api/admin/analytics/live-hours?period=week&includePending=true')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(hoursRes.body.period).toBe('week');
    expect(hoursRes.body.hourlyBreakdown).toHaveLength(24);
    expect(hoursRes.body.weeklyBreakdown).toHaveLength(7);
    expect(hoursRes.body.summary.totalMinutes).toBeGreaterThan(0);
    expect(hoursRes.body.users.length).toBeGreaterThanOrEqual(1);

    // 2. Admin reads usage overview
    const overviewRes = await request(app.getHttpServer())
      .get('/api/admin/monitoring/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(overviewRes.body.ai.totalCalls).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.api.totalRequests).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.dailyChart).toHaveLength(14);

    // 3. Admin reads AI logs & API logs
    const aiLogsRes = await request(app.getHttpServer())
      .get('/api/admin/monitoring/ai-logs?page=1&pageSize=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(aiLogsRes.body.total).toBeGreaterThanOrEqual(1);

    const apiLogsRes = await request(app.getHttpServer())
      .get('/api/admin/monitoring/api-logs?page=1&pageSize=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(apiLogsRes.body.total).toBeGreaterThanOrEqual(1);

    // 4. AI Quota Circuit Breaker: pause AI -> submissions skip AI & route directly to NEEDS_REVIEW
    const aiCallsBeforePause = overviewRes.body.ai.totalCalls as number;
    const pauseRes = await request(app.getHttpServer())
      .patch('/api/admin/monitoring/ai-limits')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        aiPaused: true,
        aiDailyCallLimit: 50,
        aiDailyTokenLimit: 250000,
        aiMonthlyCostLimitUsd: 5,
      })
      .expect(200);

    expect(pauseRes.body.effectivePaused).toBe(true);
    expect(pauseRes.body.pauseReasonCode).toBe('MANUAL_PAUSED');

    const pausedPhone = `096${uniqueSuffix}3`;
    const regPaused = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        phone: pausedPhone,
        fullName: `Thí Sinh AI Paused ${uniqueSuffix}`,
        password: 'Password@123',
      })
      .expect(201);

    try {
      const inLivePaused = await createUniquePng(701);
      const summaryPaused = await createUniquePng(702);
      const subRes = await request(app.getHttpServer())
        .post('/api/submissions')
        .set('Authorization', `Bearer ${regPaused.body.accessToken}`)
        .field('platform', 'TIKTOK')
        .field('channelUrl', 'https://www.tiktok.com/@paused-ai/live')
        .attach('inLiveImage', inLivePaused, 'inlive.png')
        .attach('summaryImage', summaryPaused, 'summary.png')
        .expect(201);

      expect(subRes.body.status).toBe('NEEDS_REVIEW');
      expect(subRes.body.rejectionReason).toBeNull();
      expect(subRes.body.durationMinutes).toBe(0);
      expect(subRes.body.aiConfidence).toBe(0);

      // Verify AI Vision was NOT invoked while paused
      const overviewAfterPause = await request(app.getHttpServer())
        .get('/api/admin/monitoring/overview')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(overviewAfterPause.body.ai.totalCalls).toBe(aiCallsBeforePause);
      expect(overviewAfterPause.body.aiGuard.effectivePaused).toBe(true);

      // Verify Admin Option 1: Verify Link + On-demand AI analysis works EVEN while global AI is paused!
      const verifyLinkRes = await request(app.getHttpServer())
        .get(`/api/admin/submissions/${subRes.body.id}/verify-link`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(verifyLinkRes.body.detectedPlatform).toBe('TIKTOK');
      expect(verifyLinkRes.body.matchesDeclaredPlatform).toBe(true);
      expect(verifyLinkRes.body.channelHandle).toBe('@paused-ai');

      const analyzeRes = await request(app.getHttpServer())
        .post(`/api/admin/submissions/${subRes.body.id}/analyze-ai`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-mock-ai-scenario', 'valid')
        .expect(201);
      expect(analyzeRes.body.durationMinutes).toBe(125);
      expect(analyzeRes.body.viewsCount).toBe(14850);
      expect(analyzeRes.body.status).toBe('NEEDS_REVIEW');
      expect(
        analyzeRes.body.auditLogs.some(
          (l: { action: string }) => l.action === 'ADMIN_AI_ANALYZED',
        ),
      ).toBe(true);
    } finally {
      await prisma.user.deleteMany({ where: { id: regPaused.body.user.id } });
      await request(app.getHttpServer())
        .patch('/api/admin/monitoring/ai-limits')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          aiPaused: false,
          aiDailyCallLimit: 200,
          aiDailyTokenLimit: 500000,
          aiMonthlyCostLimitUsd: 10,
        })
        .expect(200);
    }
  });

  it('Admin Connection Diagnostics + Exhaustive Security & Anti-Spam Suite (RBAC, IDOR, Magic-Byte, XSS URL)', async () => {
    // 1. Admin Connection Diagnostics (database, redis, storage, gemini) + RBAC 403 for contestant
    await request(app.getHttpServer())
      .post('/api/admin/monitoring/test-connections')
      .set('Authorization', `Bearer ${contestantToken}`)
      .expect(403);

    const connRes = await request(app.getHttpServer())
      .post('/api/admin/monitoring/test-connections')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(['HEALTHY', 'DEGRADED']).toContain(connRes.body.overallStatus);
    expect(connRes.body.checks).toHaveLength(4);
    const dbCheck = connRes.body.checks.find(
      (c: { key: string }) => c.key === 'database',
    );
    const storageCheck = connRes.body.checks.find(
      (c: { key: string }) => c.key === 'storage',
    );
    expect(dbCheck.status).toBe('OK');
    expect(storageCheck.status).toBe('OK');

    // 2. XSS / Bad Protocol URL Injection rejected with 400
    await request(app.getHttpServer())
      .post('/api/submissions/link')
      .set('Authorization', `Bearer ${contestantToken}`)
      .send({
        platform: 'TIKTOK',
        channelUrl: 'javascript:alert(1)',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/submissions/link')
      .set('Authorization', `Bearer ${contestantToken}`)
      .send({
        platform: 'FACEBOOK',
        channelUrl: 'data:text/html,<script>alert(1)</script>',
      })
      .expect(400);

    // 3. Magic-Byte Spoofing Attack: HTML/Script disguised as .jpg rejected with 400
    const fakeScriptBuf = Buffer.from(
      '<html><script>alert("xss")</script></html>',
      'utf8',
    );
    await request(app.getHttpServer())
      .post('/api/submissions')
      .set('Authorization', `Bearer ${contestantToken}`)
      .field('platform', 'TIKTOK')
      .field('channelUrl', 'https://www.tiktok.com/@spoof/live')
      .attach('inLiveImage', fakeScriptBuf, {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      })
      .attach('summaryImage', fakeScriptBuf, {
        filename: 'evil2.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    // 4. IDOR Protection: User B cannot upload proof to User A's LINK_SUBMITTED session (403 Forbidden)
    const phoneA = `095${uniqueSuffix}4`;
    const phoneB = `094${uniqueSuffix}5`;
    const [regA, regB] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ phone: phoneA, fullName: 'User A IDOR', password: 'Password@123' })
        .expect(201),
      request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ phone: phoneB, fullName: 'User B IDOR', password: 'Password@123' })
        .expect(201),
    ]);

    try {
      const linkA = await request(app.getHttpServer())
        .post('/api/submissions/link')
        .set('Authorization', `Bearer ${regA.body.accessToken}`)
        .send({
          platform: 'TIKTOK',
          channelUrl: 'https://www.tiktok.com/@usera/live',
          sessionSlot: 1,
        })
        .expect(201);

      const validPng1 = await createUniquePng(801);
      const validPng2 = await createUniquePng(802);

      // Attacker (User B) tries to hijack User A's submission ID -> 403 Forbidden
      await request(app.getHttpServer())
        .post(`/api/submissions/${linkA.body.id}/proof`)
        .set('Authorization', `Bearer ${regB.body.accessToken}`)
        .attach('inLiveImage', validPng1, 'inlive.png')
        .attach('summaryImage', validPng2, 'summary.png')
        .expect(403);

      // Contestant blocked from Admin verify-link & analyze-ai endpoints -> 403 Forbidden
      await request(app.getHttpServer())
        .get(`/api/admin/submissions/${linkA.body.id}/verify-link`)
        .set('Authorization', `Bearer ${regA.body.accessToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .post(`/api/admin/submissions/${linkA.body.id}/analyze-ai`)
        .set('Authorization', `Bearer ${regA.body.accessToken}`)
        .expect(403);
    } finally {
      await prisma.user.deleteMany({
        where: { id: { in: [regA.body.user.id, regB.body.user.id] } },
      });
    }
  });

  it('Change Password + Admin User Management & Reset Password + Public Duration/Count Awards + 3-Sheet Excel Export', async () => {
    const pwdPhone = `093${uniqueSuffix}6`;
    const regRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        phone: pwdPhone,
        fullName: `Thí Sinh Đổi Mật Khẩu ${uniqueSuffix}`,
        employeeCode: 'NV-PWD',
        password: 'OldPassword@123',
      })
      .expect(201);

    const userId = regRes.body.user.id as string;
    const userToken = regRes.body.accessToken as string;

    try {
      // 1. Wrong current password -> 400 BadRequest (does not return 401 so user stays logged in)
      await request(app.getHttpServer())
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          currentPassword: 'WrongPassword',
          newPassword: 'NewPassword@456',
        })
        .expect(400);

      // 2. Valid self-service change password -> 200, old JWT immediately revoked (401), fresh token & new login work!
      const changeRes = await request(app.getHttpServer())
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          currentPassword: 'OldPassword@123',
          newPassword: 'NewPassword@456',
        })
        .expect(200);
      expect(changeRes.body.success).toBe(true);
      expect(changeRes.body.accessToken).toBeTruthy();

      // Old session JWT must be rejected immediately with 401!
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(401);

      // Fresh JWT returned to current device works immediately!
      const freshToken = changeRes.body.accessToken as string;
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshToken}`)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ phone: pwdPhone, password: 'NewPassword@456' })
        .expect(200);

      // 3. Contestant blocked from Admin user list & reset password -> 403
      await request(app.getHttpServer())
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${freshToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/admin/users/${userId}/reset-password`)
        .set('Authorization', `Bearer ${freshToken}`)
        .send({ newPassword: 'Hacked@999' })
        .expect(403);

      // 4. Admin lists users & resets password -> revokes freshToken immediately (401)!
      const usersRes = await request(app.getHttpServer())
        .get(`/api/admin/users?search=${encodeURIComponent(pwdPhone)}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(
        usersRes.body.some((u: { id: string }) => u.id === userId),
      ).toBe(true);

      const resetRes = await request(app.getHttpServer())
        .patch(`/api/admin/users/${userId}/reset-password`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ newPassword: 'AdminReset@789' })
        .expect(200);
      expect(resetRes.body.success).toBe(true);

      // Previously active token MUST be revoked immediately after Admin reset!
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ phone: pwdPhone, password: 'AdminReset@789' })
        .expect(200);

      // 5. Public Leaderboard Awards (duration & sessions) via REST & GraphQL
      const durationLb = await request(app.getHttpServer())
        .get('/api/leaderboard?period=all&sortBy=duration')
        .expect(200);
      expect(Array.isArray(durationLb.body)).toBe(true);

      const sessionsLb = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: `query { leaderboard(period: "all", sortBy: "sessions") { rank userId approvedSessions totalDurationMinutes score } }`,
        })
        .expect(200);
      expect(Array.isArray(sessionsLb.body.data.leaderboard)).toBe(true);

      // 6. Excel .xlsx export includes 3 sheets (Submissions, Score Leaderboard, Duration & Count Awards)
      const xlsxRes = await request(app.getHttpServer())
        .get('/api/admin/submissions/export?format=xlsx')
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200);

      const ExcelJS = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(xlsxRes.body);
      const sheetNames = wb.worksheets.map((ws) => ws.name);
      expect(sheetNames).toEqual([
        'Danh sách bài nộp',
        'Bảng xếp hạng',
        'Giải Thời lượng & Số lượng',
      ]);
    } finally {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  });

  it('Admin User Management CRUD: create, filter by role, update + revoke session, self-guardrails, delete', async () => {
    const managedPhone = `097${String(Date.now()).slice(-7)}`;
    let createdId = '';
    try {
      // 1. Contestant cannot create users -> 403
      await request(app.getHttpServer())
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${contestantToken}`)
        .send({
          phone: managedPhone,
          fullName: 'Unauthorized Create',
          role: 'CONTESTANT',
          password: 'Password@123',
        })
        .expect(403);

      // 2. Admin creates new contestant
      const createRes = await request(app.getHttpServer())
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          phone: managedPhone,
          fullName: 'Nhân sự Sales Mới',
          employeeCode: 'SALES-88',
          role: 'CONTESTANT',
          password: 'Password@123',
        })
        .expect(201);
      createdId = createRes.body.id;
      expect(createRes.body.role).toBe('CONTESTANT');
      expect(createRes.body.employeeCode).toBe('SALES-88');

      // Duplicate phone rejected with 409
      await request(app.getHttpServer())
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          phone: managedPhone,
          fullName: 'Duplicate Phone',
          role: 'CONTESTANT',
          password: 'Password@123',
        })
        .expect(409);

      // 3. New user logs in -> gets valid JWT
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ phone: managedPhone, password: 'Password@123' })
        .expect(200);
      const userJwt = loginRes.body.accessToken as string;

      // 4. Filter by role=CONTESTANT finds user
      const filteredRes = await request(app.getHttpServer())
        .get(`/api/admin/users?role=CONTESTANT&search=${managedPhone}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(filteredRes.body).toHaveLength(1);
      expect(filteredRes.body[0].id).toBe(createdId);

      // 5. Admin updates name + promotes role to ADMIN -> revokes old userJwt!
      const updateRes = await request(app.getHttpServer())
        .patch(`/api/admin/users/${createdId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          phone: managedPhone,
          fullName: 'Trưởng nhóm Sales',
          employeeCode: 'LEAD-01',
          role: 'ADMIN',
        })
        .expect(200);
      expect(updateRes.body.fullName).toBe('Trưởng nhóm Sales');
      expect(updateRes.body.role).toBe('ADMIN');

      // Old JWT must be rejected immediately because role changed
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${userJwt}`)
        .expect(401);

      // 6. Admin self-delete guardrail -> 400
      const adminMe = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      await request(app.getHttpServer())
        .delete(`/api/admin/users/${adminMe.body.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      // 7. Admin deletes created user cleanly -> 200
      const deleteRes = await request(app.getHttpServer())
        .delete(`/api/admin/users/${createdId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(deleteRes.body.success).toBe(true);
      createdId = '';
    } finally {
      if (createdId) {
        await prisma.user.deleteMany({ where: { id: createdId } });
      }
    }
  });
});
