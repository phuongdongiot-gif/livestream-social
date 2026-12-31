import { expect, Page, test } from '@playwright/test';
import * as fs from 'fs';
import * as zlib from 'zlib';

/**
 * Pure Node PNG generator (zero external dependencies) that produces valid,
 * visually distinct 64x64 RGB PNG buffers so sharp dHash yields unique hashes per seed.
 */
function makeUniquePngBuffer(seed: number): Buffer {
  const width = 64;
  const height = 64;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const bx = Math.floor(x / 8);
      const by = Math.floor(y / 8);
      const v =
        ((bx * 37 + by * 19 + seed * 101) ^ (seed * 17 + bx * by * 3)) % 7;
      const lum = v < 3 ? 240 : 20;
      const p = rowStart + 1 + x * 3;
      raw[p] = lum;
      raw[p + 1] = (lum + seed * 23) % 256;
      raw[p + 2] = (255 - lum + seed * 11) % 256;
    }
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }

  function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function loginViaUi(page: Page, phone: string, password: string) {
  await page.goto('/login');
  await page.fill('#phone', phone);
  await page.fill('#password', password);
  await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click();
}

async function interceptMockScenario(page: Page, scenario: string) {
  await page.route('**/api/submissions', async (route) => {
    if (route.request().method() === 'POST') {
      const headers = {
        ...route.request().headers(),
        'x-mock-ai-scenario': scenario,
      };
      await route.continue({ headers });
    } else {
      await route.continue();
    }
  });
}

test.describe.serial('Comprehensive QA Suite — Functional, Anti-Fraud, UX & Security', () => {
  const suffix = String(Date.now()).slice(-6);
  const seedBase = Number(suffix.slice(-3)) + 100;
  const contestantPhone = `097${suffix}9`;
  const contestantName = `Playwright Contestant ${suffix}`;
  const contestantPassword = 'Password@123';
  const duplicateSummaryBuffer = makeUniquePngBuffer(seedBase + 29);

  test('TC-01: Auth validation (Zod), wrong password error toast & password visibility toggle', async ({
    page,
  }) => {
    await page.goto('/login');

    // Empty submit triggers client-side Zod validation
    await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.locator('form p.text-rose-600').first()).toBeVisible();

    // Password toggle works smoothly
    const passwordInput = page.locator('#password');
    await passwordInput.fill('WrongPass@123');
    await expect(passwordInput).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(passwordInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
    await expect(passwordInput).toHaveAttribute('type', 'password');

    // Wrong credentials show GraphQL error toast and stay on /login
    await page.fill('#phone', '0900000000');
    await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByText(/không đúng|thất bại/i).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('TC-02: Register contestant, Auto-Approve & GraphQL Leaderboard sync', async ({
    page,
  }) => {
    await page.goto('/register');
    await page.fill('#fullName', contestantName);
    await page.fill('#phone', contestantPhone);
    await page.fill('#employeeCode', `PW-${suffix}`);
    await page.fill('#password', contestantPassword);
    await page.getByRole('button', { name: 'Đăng ký tài khoản' }).click();

    await expect(page).toHaveURL(/\/submit/);
    await expect(page.getByText('Hôm nay bạn đã nộp: 0 / 3 phiên')).toBeVisible();

    // Submit empty first to confirm form validation
    await page.getByTestId('submit-livestream-btn').click();
    await expect(
      page.getByText('Vui lòng nhập đường dẫn kênh hoặc phiên LIVE.'),
    ).toBeVisible();
    await expect(
      page.getByText('Vui lòng tải lên Ảnh 1 (Ảnh đang LIVE có banner dự án).'),
    ).toBeVisible();
    await expect(
      page.getByText('Vui lòng tải lên Ảnh 2 (Ảnh báo cáo tổng kết sau LIVE).'),
    ).toBeVisible();

    // Fill valid submission
    await page.getByTestId('platform-tiktok').click();
    await page.fill('#channelUrl', `https://www.tiktok.com/@pw${suffix}/live`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-valid.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 11),
    });
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-valid.png',
      mimeType: 'image/png',
      buffer: duplicateSummaryBuffer,
    });

    await page.getByTestId('submit-livestream-btn').click();

    // Verify Result Modal
    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Hợp lệ', { exact: true })).toBeVisible();
    await expect(modal.getByText('14.850')).toBeVisible();

    // Close modal & check quota incremented to 1 / 3
    await page.keyboard.press('Escape');
    await expect(page.getByText('Hôm nay bạn đã nộp: 1 / 3 phiên')).toBeVisible();

    // Verify GraphQL Leaderboard sync
    await page.goto('/leaderboard');
    await page.getByPlaceholder('Tìm tên hoặc mã NV...').fill(suffix);
    const row = page.locator('tbody tr', { hasText: contestantName });
    await expect(row).toBeVisible();
    await expect(row.getByText('14.850')).toBeVisible();
  });

  test('TC-03: Anti-Fraud duplicate pHash rejection (quota stays 1/3)', async ({
    page,
  }) => {
    await loginViaUi(page, contestantPhone, contestantPassword);
    await expect(page).toHaveURL(/\/submit/);

    await page.getByTestId('platform-tiktok').click();
    await page.fill('#channelUrl', `https://www.tiktok.com/@pw${suffix}/live-dup`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-dup.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 31),
    });
    // Reuse identical summaryImage buffer from TC-02
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-dup.png',
      mimeType: 'image/png',
      buffer: duplicateSummaryBuffer,
    });

    await page.getByTestId('submit-livestream-btn').click();

    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Từ chối', { exact: true })).toBeVisible();
    await expect(modal.getByText(/đã được sử dụng/i)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByText('Hôm nay bạn đã nộp: 1 / 3 phiên')).toBeVisible();
  });

  test('TC-04: Rule Engine rejects short duration (< 90 phút) & preserves quota', async ({
    page,
  }) => {
    await loginViaUi(page, contestantPhone, contestantPassword);
    await expect(page).toHaveURL(/\/submit/);

    await interceptMockScenario(page, 'short_duration');

    await page.getByTestId('platform-facebook').click();
    await page.fill('#channelUrl', `https://www.facebook.com/pw${suffix}/videos/short`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-short.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 41),
    });
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-short.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 43),
    });

    await page.getByTestId('submit-livestream-btn').click();

    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Từ chối', { exact: true })).toBeVisible();
    await expect(modal.getByText(/90 phút/i)).toBeVisible();

    await page.unroute('**/api/submissions');
    await page.keyboard.press('Escape');
    await expect(page.getByText('Hôm nay bạn đã nộp: 1 / 3 phiên')).toBeVisible();
  });

  test('TC-05: Rule Engine rejects expired > 24h window & preserves quota', async ({
    page,
  }) => {
    await loginViaUi(page, contestantPhone, contestantPassword);
    await expect(page).toHaveURL(/\/submit/);

    await interceptMockScenario(page, 'expired_24h');

    await page.getByTestId('platform-tiktok').click();
    await page.fill('#channelUrl', `https://www.tiktok.com/@pw${suffix}/live-expired`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-expired.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 47),
    });
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-expired.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 53),
    });

    await page.getByTestId('submit-livestream-btn').click();

    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Từ chối', { exact: true })).toBeVisible();
    await expect(modal.getByText(/24 giờ/i)).toBeVisible();

    await page.unroute('**/api/submissions');
    await page.keyboard.press('Escape');
    await expect(page.getByText('Hôm nay bạn đã nộp: 1 / 3 phiên')).toBeVisible();
  });

  test('TC-06: Manual Review (low_confidence), History filters/modal, Admin Lightbox & Approve -> Leaderboard update', async ({
    page,
  }) => {
    await loginViaUi(page, contestantPhone, contestantPassword);
    await expect(page).toHaveURL(/\/submit/);

    await interceptMockScenario(page, 'low_confidence');

    await page.getByTestId('platform-facebook').click();
    await page.fill('#channelUrl', `https://www.facebook.com/pw${suffix}/videos/lowconf`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-lowconf.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 59),
    });
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-lowconf.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 61),
    });

    await page.getByTestId('submit-livestream-btn').click();

    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Chờ duyệt', { exact: true })).toBeVisible();

    await page.unroute('**/api/submissions');

    // Check /my-submissions filter tabs & detail modal
    await page.goto('/my-submissions');
    await expect(page.getByText('Hôm nay: 2 / 3 phiên hợp lệ')).toBeVisible();

    await page.getByRole('tab', { name: 'Chờ duyệt' }).click();
    await expect(page.getByRole('main').getByText('Chờ duyệt').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Từ chối' }).click();
    await expect(page.getByRole('main').getByText('Từ chối').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Hợp lệ' }).click();
    const approvedCard = page.locator('main button.pop-card').first();
    await expect(approvedCard).toBeVisible();
    await approvedCard.click();
    await expect(page.getByText('Chi tiết minh chứng phiên LIVE')).toBeVisible();
    await page.keyboard.press('Escape');

    // Login as Admin -> /admin/review -> Lightbox + Edit + Approve
    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    await page.goto('/admin/review');
    const queueBtn = page.getByRole('button', { name: new RegExp(contestantName) }).first();
    await expect(queueBtn).toBeVisible();
    await queueBtn.click();

    // Open & close Lightbox cleanly
    await page.getByRole('button', { name: 'Phóng to' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    // Edit viewsCount to 32000 and Approve
    await page.getByTestId('review-views-input').fill('32000');
    await page.getByTestId('admin-approve-btn').click();
    await expect(page.getByText('Đã duyệt bài nộp thành Hợp lệ!')).toBeVisible();

    // Verify Leaderboard updated to 14.850 + 32.000 = 46.850
    await page.goto('/leaderboard');
    await page.getByPlaceholder('Tìm tên hoặc mã NV...').fill(suffix);
    const row = page.locator('tbody tr', { hasText: contestantName });
    await expect(row).toBeVisible();
    await expect(row.getByText('46.850')).toBeVisible();
  });

  test('TC-07: Tampering alert (tampered), Daily 3/3 quota lock & Admin Reject with quick-pick reason', async ({
    page,
  }) => {
    await loginViaUi(page, contestantPhone, contestantPassword);
    await expect(page).toHaveURL(/\/submit/);
    await expect(page.getByText('Hôm nay bạn đã nộp: 2 / 3 phiên')).toBeVisible();

    await interceptMockScenario(page, 'tampered');

    await page.getByTestId('platform-tiktok').click();
    await page.fill('#channelUrl', `https://www.tiktok.com/@pw${suffix}/live-tampered`);
    await page.getByTestId('inLiveImage').setInputFiles({
      name: 'inlive-tampered.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 67),
    });
    await page.getByTestId('summaryImage').setInputFiles({
      name: 'summary-tampered.png',
      mimeType: 'image/png',
      buffer: makeUniquePngBuffer(seedBase + 71),
    });

    await page.getByTestId('submit-livestream-btn').click();

    const modal = page.getByTestId('submission-result-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Chờ duyệt', { exact: true })).toBeVisible();

    await page.unroute('**/api/submissions');
    await page.keyboard.press('Escape');

    // Quota 3 / 3 reached -> submit CTA is disabled with explicit limit text
    await expect(page.getByText('Hôm nay bạn đã nộp: 3 / 3 phiên')).toBeVisible();
    const submitBtn = page.getByTestId('submit-livestream-btn');
    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toContainText('Bạn đã đạt giới hạn 3/3 phiên trong hôm nay');

    // Login as Admin -> /admin/review -> reject validation + quick-pick chip
    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    await page.goto('/admin/review');
    const queueBtn = page.getByRole('button', { name: new RegExp(contestantName) }).first();
    await expect(queueBtn).toBeVisible();
    await queueBtn.click();

    // Clear prefilled AI reason to verify rejection-reason guard
    const reasonInput = page.getByPlaceholder('Hoặc nhập lý do từ chối cụ thể...');
    await reasonInput.fill('');
    await page.getByTestId('admin-reject-btn').click();
    await expect(page.getByText('Vui lòng chọn hoặc nhập lý do từ chối.')).toBeVisible();

    // Pick a quick-rejection chip & reject
    await page
      .getByRole('button', { name: /chỉnh sửa|Photoshop/i })
      .first()
      .click();
    await page.getByTestId('admin-reject-btn').click();
    await expect(page.getByText('Đã từ chối bài nộp.')).toBeVisible();
  });

  test('TC-08: Admin Dashboard (/admin) interactive chart toggle, session search & drill-down', async ({
    page,
  }) => {
    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    await expect(page.getByText('Phiên LIVE gần đây')).toBeVisible();
    await expect(page.getByText('Biểu đồ Hiệu suất')).toBeVisible();
    await expect(page.getByText('Chỉ số Kiểm định')).toBeVisible();
    await expect(page.getByText('Bảng điểm Thí sinh')).toBeVisible();

    // Toggle chart range 7 days <-> 14 days
    await page.getByRole('button', { name: '7 ngày' }).click();
    await page.getByRole('button', { name: '14 ngày' }).click();

    // Filter recent pastel cards and click to drill down to /admin/review?id=...
    await page.getByPlaceholder('Tìm thí sinh, SĐT...').fill(suffix);
    const sessionCard = page
      .locator('a[href^="/admin/review?id="]', { hasText: contestantName })
      .first();
    await expect(sessionCard).toBeVisible();
    await sessionCard.click();

    await expect(page).toHaveURL(/\/admin\/review\?id=/);
    await expect(page.getByText('Lịch sử thao tác')).toBeVisible();
  });

  test('TC-09: Admin Submissions (/admin/submissions) TanStack sorting, Radix Select filter & CSV BOM export', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    await page.goto('/admin/submissions');

    // Sort by Lượt xem column
    await page.getByRole('button', { name: /Lượt xem/i }).click();

    // Filter by Radix Select status = Hợp lệ
    await page.getByRole('combobox', { name: 'Lọc trạng thái' }).click();
    await page.getByRole('option', { name: 'Hợp lệ' }).click();

    // Search for our contestant
    await page.fill('#filter-search', suffix);
    await expect(page.locator('tbody tr', { hasText: contestantName }).first()).toBeVisible();

    // Verify styled Excel (.xlsx) download writes a valid OpenXML ZIP workbook (PK\x03\x04)
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Xuất Excel/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^bao-cao-livestream-.*\.xlsx$/);
    const downloadedPath = await download.path();
    expect(downloadedPath).not.toBeNull();
    const xlsxBuf = fs.readFileSync(downloadedPath!);
    expect(xlsxBuf[0]).toBe(0x50); // 'P'
    expect(xlsxBuf[1]).toBe(0x4b); // 'K'
    expect(xlsxBuf[2]).toBe(0x03);
    expect(xlsxBuf[3]).toBe(0x04);
    expect(xlsxBuf.length).toBeGreaterThan(2000);

    // Filter to contestant's REJECTED rows, tick Select All, and Bulk Delete via GraphQL
    await page.getByRole('combobox', { name: 'Lọc trạng thái' }).click();
    await page.getByRole('option', { name: 'Từ chối' }).click();
    await expect(
      page.locator('tbody tr', { hasText: contestantName }).first(),
    ).toBeVisible();

    await page.getByTestId('select-all-submissions').click();
    await expect(page.getByTestId('bulk-action-bar')).toBeVisible();
    await page.getByTestId('bulk-delete-open-btn').click();
    await page.getByTestId('bulk-delete-confirm-btn').click();
    await expect(page.getByText(/Đã xóa thành công \d+ bài nộp/i)).toBeVisible();
    await expect(page.getByTestId('bulk-action-bar')).toBeHidden();
  });

  test('TC-10: Admin Settings (/admin/settings) config persistence & clean rollback', async ({
    page,
  }) => {
    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    await page.goto('/admin/settings');
    await expect(page.getByText('Cài đặt Thể lệ Cuộc thi')).toBeVisible();

    const testKeyword = 'QA-E2E-Tag';
    await page
      .getByPlaceholder('Nhập từ khóa mới (VD: Mega Sale 2026)...')
      .fill(testKeyword);
    await page.getByRole('button', { name: 'Thêm' }).click();
    await expect(page.getByText(testKeyword)).toBeVisible();

    await page.getByRole('button', { name: 'Lưu cấu hình thể lệ' }).click();
    await expect(
      page.getByText('Đã cập nhật thể lệ cuộc thi thành công!'),
    ).toBeVisible();

    // Reload and confirm persisted in PostgreSQL
    await page.reload();
    await expect(page.getByText(testKeyword)).toBeVisible();

    // Clean rollback so DB config stays pristine
    await page.getByRole('button', { name: `Xóa ${testKeyword}` }).click();
    await page.getByRole('button', { name: 'Lưu cấu hình thể lệ' }).click();
    await expect(
      page.getByText('Đã cập nhật thể lệ cuộc thi thành công!'),
    ).toBeVisible();
  });

  test('TC-11: Security — ?next= redirect preservation, RBAC guards & logout flow', async ({
    page,
  }) => {
    // Unauthenticated access to /my-submissions preserves ?next=
    await page.goto('/my-submissions');
    await expect(page).toHaveURL(/\/login\?next=%2Fmy-submissions/);

    // Login redirects directly back to /my-submissions
    await page.fill('#phone', contestantPhone);
    await page.fill('#password', contestantPassword);
    await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/\/my-submissions/);

    // Contestant blocked across all Admin routes -> redirected to /submit
    for (const adminRoute of [
      '/admin',
      '/admin/review',
      '/admin/submissions',
      '/admin/settings',
    ]) {
      await page.goto(adminRoute);
      await expect(page).toHaveURL(/\/submit/);
    }

    // Logout clears session and redirects to /login
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login/);

    // Unauthenticated /submit redirects to /login?next=%2Fsubmit
    await page.goto('/submit');
    await expect(page).toHaveURL(/\/login\?next=%2Fsubmit/);
  });

  test('TC-12: UI/UX touch targets, CTA height (>=48px), mobile dock, responsive (375x812 & 1440x900) & zero errors', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await loginViaUi(page, '0900000000', 'Admin@123');
    await expect(page).toHaveURL(/\/admin/);

    // Mobile Touch & Layout Ergonomics Audit (375x812)
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/submit', { waitUntil: 'networkidle' });

    // Submit CTA height regression guard (must be h-14 = 56px, never squished)
    const submitBox = await page.getByTestId('submit-livestream-btn').boundingBox();
    expect(submitBox).not.toBeNull();
    expect(submitBox!.height).toBeGreaterThanOrEqual(48);

    // Platform cards stack 1-column cleanly on 375px mobile with zero horizontal clipping
    const tiktokBox = await page.getByTestId('platform-tiktok').boundingBox();
    const fbBox = await page.getByTestId('platform-facebook').boundingBox();
    expect(tiktokBox).not.toBeNull();
    expect(fbBox).not.toBeNull();
    expect(tiktokBox!.x + tiktokBox!.width).toBeLessThanOrEqual(375);
    expect(fbBox!.x + fbBox!.width).toBeLessThanOrEqual(375);
    expect(fbBox!.y).toBeGreaterThan(tiktokBox!.y);

    // Mobile bottom dock links all >= 44px touch height
    const mobileDockLinks = page.locator('nav[aria-label="Điều hướng di động"] a');
    expect(await mobileDockLinks.count()).toBe(4);
    for (let i = 0; i < 4; i++) {
      const box = await mobileDockLinks.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Tap mobile dock navigation smoothly
    await mobileDockLinks.nth(2).click();
    await expect(page).toHaveURL(/\/leaderboard/);

    // Admin mobile top nav links all >= 44px touch height and no clipping
    await page.goto('/admin', { waitUntil: 'networkidle' });
    const adminMobileLinks = page.locator(
      'nav[aria-label="Điều hướng quản trị di động"] a',
    );
    expect(await adminMobileLinks.count()).toBe(4);
    for (let i = 0; i < 4; i++) {
      const box = await adminMobileLinks.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    }

    // Desktop: verify both ImageDropzone boxes have equal height & zero "LiveArena" text
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/submit', { waitUntil: 'networkidle' });
    const dropzones = page.locator('div[role="button"]');
    expect(await dropzones.count()).toBeGreaterThanOrEqual(2);
    const dz1 = await dropzones.nth(0).boundingBox();
    const dz2 = await dropzones.nth(1).boundingBox();
    expect(dz1).not.toBeNull();
    expect(dz2).not.toBeNull();
    expect(Math.abs(dz1!.height - dz2!.height)).toBeLessThanOrEqual(2);
    await expect(page.getByText('LiveArena')).toHaveCount(0);

    // Full 9-route responsive & zero-overflow sweep on Mobile (375x812) and Desktop (1440x900)
    const routes = [
      '/',
      '/submit',
      '/my-submissions',
      '/leaderboard',
      '/account',
      '/admin',
      '/admin/review',
      '/admin/submissions',
      '/admin/settings',
    ];

    const viewports = [
      { name: 'Mobile', width: 375, height: 812 },
      { name: 'Desktop', width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow detected on ${route} at ${vp.name} (${vp.width}x${vp.height}): scrollWidth=${overflow.scrollWidth} > clientWidth=${overflow.clientWidth}`,
        ).toBeLessThanOrEqual(overflow.clientWidth);
      }
    }

    expect(errors, `Browser console/page errors found:\n${errors.join('\n')}`).toEqual(
      [],
    );
  });
});
