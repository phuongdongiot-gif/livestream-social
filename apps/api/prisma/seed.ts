import {
  PrismaClient,
  Platform,
  SubmissionStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

function ensureSeedImage(
  uploadDir: string,
  filename: string,
  title: string,
  subtitle: string,
  metrics: string,
  accent: string,
) {
  const seedDir = path.join(uploadDir, 'seed');
  fs.mkdirSync(seedDir, { recursive: true });
  const filePath = path.join(seedDir, filename);
  if (fs.existsSync(filePath)) return;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
  </defs>
  <rect width="720" height="1280" fill="url(#bg)"/>
  <rect x="40" y="60" width="640" height="90" rx="20" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-width="2"/>
  <text x="72" y="116" fill="#f8fafc" font-family="Arial, sans-serif" font-size="30" font-weight="bold">${title}</text>
  <rect x="40" y="200" width="640" height="520" rx="24" fill="#0b1220" stroke="#334155" stroke-width="2"/>
  <text x="360" y="420" text-anchor="middle" fill="${accent}" font-family="Arial, sans-serif" font-size="42" font-weight="bold">LIVESTREAM CONTEST 2026</text>
  <text x="360" y="485" text-anchor="middle" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="28">${subtitle}</text>
  <rect x="40" y="770" width="640" height="220" rx="24" fill="#111827" stroke="#334155" stroke-width="2"/>
  <text x="72" y="835" fill="#94a3b8" font-family="Arial, sans-serif" font-size="24">THONG SO PHIEN LIVE</text>
  <text x="72" y="905" fill="#f8fafc" font-family="Arial, sans-serif" font-size="34" font-weight="bold">${metrics}</text>
  <text x="72" y="1210" fill="#64748b" font-family="Arial, sans-serif" font-size="22">Minh chung duoc tao cho du lieu mau he thong</text>
</svg>`;
  fs.writeFileSync(filePath, svg, 'utf8');
}

async function main() {
  console.log('Seeding database...');
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));

  // 1. Default ContestConfig
  await prisma.contestConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      maxSessionsPerDay: 3,
      minDurationMinutes: 90,
      submitWindowHours: 24,
      projectKeywords: [
        'Livestream Contest',
        'Cuộc thi Livestream',
        'Mega Live',
        'Dự án 2026',
      ],
    },
  });

  // 2. Admin user (0900000000 / Admin@123)
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const admin = await prisma.user.upsert({
    where: { phone: '0900000000' },
    update: {
      fullName: 'Quản trị viên Hệ thống',
      role: UserRole.ADMIN,
      passwordHash: adminPasswordHash,
    },
    create: {
      phone: '0900000000',
      fullName: 'Quản trị viên Hệ thống',
      employeeCode: 'ADMIN-001',
      role: UserRole.ADMIN,
      passwordHash: adminPasswordHash,
    },
  });

  // 3. 5 Sample Contestants
  const contestantPasswordHash = await bcrypt.hash('Contestant@123', 10);
  const contestantSpecs = [
    { phone: '0911111111', fullName: 'Nguyễn Minh Anh', employeeCode: 'NV-101' },
    { phone: '0922222222', fullName: 'Trần Hoàng Nam', employeeCode: 'NV-102' },
    { phone: '0933333333', fullName: 'Lê Thị Thu Hà', employeeCode: 'NV-103' },
    { phone: '0944444444', fullName: 'Phạm Đức Mạnh', employeeCode: 'NV-104' },
    { phone: '0955555555', fullName: 'Võ Ngọc Linh', employeeCode: 'NV-105' },
  ];

  const contestants = [];
  for (const spec of contestantSpecs) {
    const user = await prisma.user.upsert({
      where: { phone: spec.phone },
      update: {
        fullName: spec.fullName,
        employeeCode: spec.employeeCode,
      },
      create: {
        phone: spec.phone,
        fullName: spec.fullName,
        employeeCode: spec.employeeCode,
        role: UserRole.CONTESTANT,
        passwordHash: contestantPasswordHash,
      },
    });
    contestants.push(user);
  }

  // 4. 10 Sample LiveSubmissions (only create if none exist yet so seed is idempotent)
  const existingCount = await prisma.liveSubmission.count();
  if (existingCount === 0) {
    const now = Date.now();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;

    const sampleData = [
      {
        userId: contestants[0].id,
        platform: Platform.TIKTOK,
        channelUrl: 'https://www.tiktok.com/@minhanh.live/live',
        inLiveImageUrl: '/uploads/seed/inlive-1.svg',
        summaryImageUrl: '/uploads/seed/summary-1.svg',
        summaryImagePhash: '0000000000000000',
        aiConfidence: 0.96,
        tamperingScore: 0.05,
        hasProjectBranding: true,
        durationMinutes: 135,
        viewsCount: 18420,
        interactionsCount: 2450,
        liveEndedAt: new Date(now - 5 * hour),
        submittedAt: new Date(now - 4 * hour),
        status: SubmissionStatus.APPROVED,
        rejectionReason: null,
        notes: 'Phiên LIVE rõ nét, đầy đủ banner dự án.',
      },
      {
        userId: contestants[0].id,
        platform: Platform.FACEBOOK,
        channelUrl: 'https://www.facebook.com/minhanh.official/videos/1001',
        inLiveImageUrl: '/uploads/seed/inlive-2.svg',
        summaryImageUrl: '/uploads/seed/summary-2.svg',
        summaryImagePhash: 'ffffffffffffffff',
        aiConfidence: 0.94,
        tamperingScore: 0.08,
        hasProjectBranding: true,
        durationMinutes: 112,
        viewsCount: 12300,
        interactionsCount: 1680,
        liveEndedAt: new Date(now - 1 * day - 3 * hour),
        submittedAt: new Date(now - 1 * day - 2 * hour),
        status: SubmissionStatus.APPROVED,
        rejectionReason: null,
        notes: 'Đạt chuẩn thể lệ.',
      },
      {
        userId: contestants[1].id,
        platform: Platform.TIKTOK,
        channelUrl: 'https://www.tiktok.com/@hoangnam.store/live',
        inLiveImageUrl: '/uploads/seed/inlive-3.svg',
        summaryImageUrl: '/uploads/seed/summary-3.svg',
        summaryImagePhash: 'f0f0f0f0f0f0f0f0',
        aiConfidence: 0.95,
        tamperingScore: 0.04,
        hasProjectBranding: true,
        durationMinutes: 160,
        viewsCount: 24900,
        interactionsCount: 3890,
        liveEndedAt: new Date(now - 6 * hour),
        submittedAt: new Date(now - 5 * hour),
        status: SubmissionStatus.APPROVED,
        rejectionReason: null,
        notes: 'Tương tác cao, thông tin rõ ràng.',
      },
      {
        userId: contestants[1].id,
        platform: Platform.FACEBOOK,
        channelUrl: 'https://www.facebook.com/hoangnam.store/videos/2002',
        inLiveImageUrl: '/uploads/seed/inlive-4.svg',
        summaryImageUrl: '/uploads/seed/summary-4.svg',
        summaryImagePhash: '0f0f0f0f0f0f0f0f',
        aiConfidence: 0.91,
        tamperingScore: 0.12,
        hasProjectBranding: true,
        durationMinutes: 98,
        viewsCount: 8450,
        interactionsCount: 920,
        liveEndedAt: new Date(now - 2 * day - 4 * hour),
        submittedAt: new Date(now - 2 * day - 3 * hour),
        status: SubmissionStatus.APPROVED,
        rejectionReason: null,
        notes: 'Hợp lệ.',
      },
      {
        userId: contestants[2].id,
        platform: Platform.TIKTOK,
        channelUrl: 'https://www.tiktok.com/@thuha.beauty/live',
        inLiveImageUrl: '/uploads/seed/inlive-5.svg',
        summaryImageUrl: '/uploads/seed/summary-5.svg',
        summaryImagePhash: 'aaaa5555aaaa5555',
        aiConfidence: 0.93,
        tamperingScore: 0.09,
        hasProjectBranding: true,
        durationMinutes: 120,
        viewsCount: 15200,
        interactionsCount: 2100,
        liveEndedAt: new Date(now - 3 * day - 2 * hour),
        submittedAt: new Date(now - 3 * day - 1 * hour),
        status: SubmissionStatus.APPROVED,
        rejectionReason: null,
        notes: 'Hợp lệ.',
      },
      {
        userId: contestants[2].id,
        platform: Platform.FACEBOOK,
        channelUrl: 'https://www.facebook.com/thuha.beauty/videos/3003',
        inLiveImageUrl: '/uploads/seed/inlive-6.svg',
        summaryImageUrl: '/uploads/seed/summary-6.svg',
        summaryImagePhash: '5555aaaa5555aaaa',
        aiConfidence: 0.68,
        tamperingScore: 0.18,
        hasProjectBranding: true,
        durationMinutes: 105,
        viewsCount: 7300,
        interactionsCount: 640,
        liveEndedAt: new Date(now - 4 * hour),
        submittedAt: new Date(now - 3 * hour),
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason: 'Ảnh mờ hoặc AI đọc độ tin cậy thấp',
        notes: 'Ảnh tổng kết hơi mờ ở phần lượt xem, cần Admin kiểm tra lại.',
      },
      {
        userId: contestants[3].id,
        platform: Platform.TIKTOK,
        channelUrl: 'https://www.tiktok.com/@ducmanh.tech/live',
        inLiveImageUrl: '/uploads/seed/inlive-7.svg',
        summaryImageUrl: '/uploads/seed/summary-7.svg',
        summaryImagePhash: 'cccc3333cccc3333',
        aiConfidence: 0.89,
        tamperingScore: 0.74,
        hasProjectBranding: true,
        durationMinutes: 140,
        viewsCount: 45000,
        interactionsCount: 5200,
        liveEndedAt: new Date(now - 8 * hour),
        submittedAt: new Date(now - 6 * hour),
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason: 'Phát hiện dấu hiệu chỉnh sửa ảnh',
        notes: 'Font chữ ở vùng số lượt xem có dấu hiệu không đồng nhất.',
      },
      {
        userId: contestants[3].id,
        platform: Platform.FACEBOOK,
        channelUrl: 'https://www.facebook.com/ducmanh.tech/videos/4004',
        inLiveImageUrl: '/uploads/seed/inlive-8.svg',
        summaryImageUrl: '/uploads/seed/summary-8.svg',
        summaryImagePhash: '3333cccc3333cccc',
        aiConfidence: 0.92,
        tamperingScore: 0.1,
        hasProjectBranding: false,
        durationMinutes: 95,
        viewsCount: 5400,
        interactionsCount: 410,
        liveEndedAt: new Date(now - 10 * hour),
        submittedAt: new Date(now - 8 * hour),
        status: SubmissionStatus.NEEDS_REVIEW,
        rejectionReason: 'Không nhận diện rõ thông tin/banner dự án trong ảnh LIVE',
        notes: 'Không thấy banner hoặc tên cuộc thi trong ảnh đang LIVE.',
      },
      {
        userId: contestants[4].id,
        platform: Platform.TIKTOK,
        channelUrl: 'https://www.tiktok.com/@ngoclinh.fashion/live',
        inLiveImageUrl: '/uploads/seed/inlive-9.svg',
        summaryImageUrl: '/uploads/seed/summary-9.svg',
        summaryImagePhash: 'ff00ff00ff00ff00',
        aiConfidence: 0.95,
        tamperingScore: 0.05,
        hasProjectBranding: true,
        durationMinutes: 72,
        viewsCount: 4100,
        interactionsCount: 380,
        liveEndedAt: new Date(now - 1 * day - 6 * hour),
        submittedAt: new Date(now - 1 * day - 5 * hour),
        status: SubmissionStatus.REJECTED,
        rejectionReason: 'Thời lượng chưa đạt tối thiểu 90 phút',
        notes: 'Thời lượng đọc được là 72 phút (< 90 phút).',
      },
      {
        userId: contestants[4].id,
        platform: Platform.FACEBOOK,
        channelUrl: 'https://www.facebook.com/ngoclinh.fashion/videos/5005',
        inLiveImageUrl: '/uploads/seed/inlive-10.svg',
        summaryImageUrl: '/uploads/seed/summary-10.svg',
        summaryImagePhash: '00ff00ff00ff00ff',
        aiConfidence: 0.94,
        tamperingScore: 0.06,
        hasProjectBranding: true,
        durationMinutes: 110,
        viewsCount: 9800,
        interactionsCount: 1150,
        liveEndedAt: new Date(now - 4 * day - 10 * hour),
        submittedAt: new Date(now - 2 * day - 5 * hour),
        status: SubmissionStatus.REJECTED,
        rejectionReason: 'Quá thời hạn nộp bài 24 giờ sau phiên LIVE',
        notes: 'Nộp sau khi kết thúc phiên LIVE hơn 24 giờ.',
      },
    ];

    for (let idx = 0; idx < sampleData.length; idx++) {
      const item = sampleData[idx];
      const accent = item.platform === Platform.TIKTOK ? '#ec4899' : '#3b82f6';
      ensureSeedImage(
        uploadDir,
        `inlive-${idx + 1}.svg`,
        `LIVE ${item.platform} #${idx + 1}`,
        item.hasProjectBranding ? 'Banner: Mega Live Du an 2026' : 'Khong co banner du an',
        `Thoi luong: ${item.durationMinutes} phut`,
        accent,
      );
      ensureSeedImage(
        uploadDir,
        `summary-${idx + 1}.svg`,
        `BAO CAO TONG KET #${idx + 1}`,
        `Nen tang: ${item.platform}`,
        `${item.durationMinutes}p | ${item.viewsCount.toLocaleString('en-US')} views | ${item.interactionsCount.toLocaleString('en-US')} tuong tac`,
        accent,
      );
      const created = await prisma.liveSubmission.create({
        data: {
          userId: item.userId,
          platform: item.platform,
          channelUrl: item.channelUrl,
          inLiveImageUrl: item.inLiveImageUrl,
          summaryImageUrl: item.summaryImageUrl,
          summaryImagePhash: item.summaryImagePhash,
          aiExtractedData: {
            platform_detected: item.platform,
            duration_minutes: item.durationMinutes,
            views_count: item.viewsCount,
            interactions_count: item.interactionsCount,
            live_ended_at_iso: item.liveEndedAt.toISOString(),
            has_project_branding: item.hasProjectBranding,
            tampering_suspicion_score: item.tamperingScore,
            confidence_score: item.aiConfidence,
            notes: item.notes,
          },
          aiConfidence: item.aiConfidence,
          tamperingScore: item.tamperingScore,
          hasProjectBranding: item.hasProjectBranding,
          durationMinutes: item.durationMinutes,
          viewsCount: item.viewsCount,
          interactionsCount: item.interactionsCount,
          liveEndedAt: item.liveEndedAt,
          submittedAt: item.submittedAt,
          status: item.status,
          rejectionReason: item.rejectionReason,
        },
      });

      if (item.status === SubmissionStatus.APPROVED) {
        await prisma.auditLog.create({
          data: {
            submissionId: created.id,
            actorId: admin.id,
            action: 'SEED_AUTO_APPROVED',
            oldStatus: SubmissionStatus.PENDING_AI,
            newStatus: SubmissionStatus.APPROVED,
            changes: {
              durationMinutes: item.durationMinutes,
              viewsCount: item.viewsCount,
              interactionsCount: item.interactionsCount,
            },
            note: 'Dữ liệu mẫu khởi tạo hệ thống',
          },
        });
      }
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
