import { AiExtractedData, SubmissionStatus } from 'shared';
import { ContestRuleConfig, RuleEngine } from './rule-engine.service';
import { getVietnamDateKey, getVietnamDayRange } from './timezone.util';

describe('RuleEngine (Pure Domain Service)', () => {
  const engine = new RuleEngine();
  const defaultConfig: ContestRuleConfig = {
    maxSessionsPerDay: 3,
    minDurationMinutes: 90,
    submitWindowHours: 24,
  };

  const submittedAt = new Date('2026-12-30T10:00:00.000Z'); // 17:00 VN time

  const buildValidAiData = (
    overrides: Partial<AiExtractedData> = {},
  ): AiExtractedData => ({
    platform_detected: 'TIKTOK',
    duration_minutes: 90,
    views_count: 10000,
    interactions_count: 1500,
    live_ended_at_iso: new Date(submittedAt.getTime() - 2 * 60 * 60 * 1000).toISOString(),
    has_project_branding: true,
    tampering_suspicion_score: 0.1,
    confidence_score: 0.95,
    notes: 'Valid proof',
    ...overrides,
  });

  // 1. Duration boundary: 89 minutes -> REJECTED
  it('1. rejects when duration is 89 minutes (< 90 minutes)', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ duration_minutes: 89 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('SHORT_DURATION');
    expect(result.rejectionReason).toContain('90 phút');
  });

  // 2. Duration boundary: 90 minutes -> APPROVED
  it('2. approves when duration is exactly 90 minutes', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ duration_minutes: 90 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.APPROVED);
    expect(result.ruleTriggered).toBe('PASSED_ALL_RULES');
    expect(result.rejectionReason).toBeNull();
  });

  // 3. 24h submit window boundary: 23h59m -> APPROVED
  it('3. approves when submitted 23h59m after liveEndedAt', () => {
    const ended23h59mAgo = new Date(
      submittedAt.getTime() - (23 * 60 + 59) * 60 * 1000,
    );
    const result = engine.evaluate({
      aiData: buildValidAiData({ live_ended_at_iso: ended23h59mAgo.toISOString() }),
      isDuplicateImage: false,
      validSessionsTodayCount: 1,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.APPROVED);
  });

  // 4. 24h submit window boundary: 24h01m -> REJECTED
  it('4. rejects when submitted 24h01m after liveEndedAt', () => {
    const ended24h01mAgo = new Date(
      submittedAt.getTime() - (24 * 60 + 1) * 60 * 1000,
    );
    const result = engine.evaluate({
      aiData: buildValidAiData({ live_ended_at_iso: ended24h01mAgo.toISOString() }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('EXPIRED_SUBMIT_WINDOW');
    expect(result.rejectionReason).toContain('24 giờ');
  });

  // 5. Future liveEndedAt -> REJECTED
  it('5. rejects when liveEndedAt is in the future', () => {
    const futureTime = new Date(submittedAt.getTime() + 5 * 60 * 1000);
    const result = engine.evaluate({
      aiData: buildValidAiData({ live_ended_at_iso: futureTime.toISOString() }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('FUTURE_LIVE_END_TIME');
  });

  // 6. Daily session limit: session 3 (existing count = 2) -> APPROVED
  it('6. approves the 3rd valid session in a day (validSessionsTodayCount = 2)', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData(),
      isDuplicateImage: false,
      validSessionsTodayCount: 2,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.APPROVED);
  });

  // 7. Daily session limit: session 4 (existing count = 3) -> REJECTED
  it('7. rejects the 4th session in a day (validSessionsTodayCount = 3)', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData(),
      isDuplicateImage: false,
      validSessionsTodayCount: 3,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('DAILY_LIMIT_EXCEEDED');
    expect(result.rejectionReason).toContain('03 phiên/ngày');
  });

  // 8. Duplicate pHash takes top priority (even if tampering/confidence issues exist)
  it('8. rejects immediately on duplicate pHash with highest priority', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({
        tampering_suspicion_score: 0.9,
        confidence_score: 0.4,
        has_project_branding: false,
      }),
      isDuplicateImage: true,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('DUPLICATE_PHASH');
    expect(result.rejectionReason).toContain('đã được sử dụng');
  });

  // 9. Tampering score > 0.6 -> NEEDS_REVIEW
  it('9. marks NEEDS_REVIEW when tampering_suspicion_score > 0.6', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ tampering_suspicion_score: 0.61 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(result.ruleTriggered).toBe('TAMPERING_SUSPECTED');
  });

  // 10. Low AI confidence < 0.8 -> NEEDS_REVIEW
  it('10. marks NEEDS_REVIEW when confidence_score < 0.8', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ confidence_score: 0.79 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(result.ruleTriggered).toBe('LOW_CONFIDENCE');
  });

  // 11. Missing project branding -> NEEDS_REVIEW
  it('11. marks NEEDS_REVIEW when has_project_branding is false', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ has_project_branding: false }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: defaultConfig,
    });

    expect(result.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(result.ruleTriggered).toBe('MISSING_BRANDING');
  });

  // 12. Vietnam timezone 00:00 boundary check (Asia/Ho_Chi_Minh = UTC+7)
  it('12. separates Vietnam calendar days accurately across 00:00 UTC+7 boundary', () => {
    // 2026-12-30 23:59:59 VN = 2026-12-30T16:59:59.000Z
    const justBeforeMidnightVn = new Date('2026-12-30T16:59:59.000Z');
    // 2026-12-31 00:00:01 VN = 2026-12-30T17:00:01.000Z
    const justAfterMidnightVn = new Date('2026-12-30T17:00:01.000Z');

    expect(getVietnamDateKey(justBeforeMidnightVn)).toBe('2026-12-30');
    expect(getVietnamDateKey(justAfterMidnightVn)).toBe('2026-12-31');

    const day30Range = getVietnamDayRange(justBeforeMidnightVn);
    const day31Range = getVietnamDayRange(justAfterMidnightVn);

    expect(day30Range.startUtc.toISOString()).toBe('2026-12-29T17:00:00.000Z');
    expect(day30Range.endUtc.toISOString()).toBe('2026-12-30T16:59:59.999Z');
    expect(day31Range.startUtc.toISOString()).toBe('2026-12-30T17:00:00.000Z');
    expect(day31Range.endUtc.toISOString()).toBe('2026-12-31T16:59:59.999Z');
  });

  // 13. manualReviewAll = true: valid submission still lands in NEEDS_REVIEW with null rejectionReason + Admin advisory
  it('13. routes valid submission to NEEDS_REVIEW with internal advisory when manualReviewAll is true', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData({ duration_minutes: 120 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: { ...defaultConfig, manualReviewAll: true },
    });

    expect(result.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(result.rejectionReason).toBeNull();
    expect(result.ruleTriggered).toBe('PASSED_ALL_RULES');
    expect(result.advisoryNote).toContain('sẵn sàng duyệt hợp lệ');
  });

  // 14. manualReviewAll = true: short duration / duplicate image do NOT immediately REJECT contestant; surfaced in advisoryNote for Admin
  it('14. shields contestant from immediate REJECTED when manualReviewAll is true while warning Admin in advisoryNote', () => {
    const shortRes = engine.evaluate({
      aiData: buildValidAiData({ duration_minutes: 45 }),
      isDuplicateImage: false,
      validSessionsTodayCount: 0,
      submittedAt,
      config: { ...defaultConfig, manualReviewAll: true },
    });

    expect(shortRes.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(shortRes.rejectionReason).toBeNull();
    expect(shortRes.advisoryNote).toContain('90 phút');

    const dupRes = engine.evaluate({
      aiData: buildValidAiData(),
      isDuplicateImage: true,
      validSessionsTodayCount: 0,
      submittedAt,
      config: { ...defaultConfig, manualReviewAll: true },
    });

    expect(dupRes.status).toBe(SubmissionStatus.NEEDS_REVIEW);
    expect(dupRes.rejectionReason).toBeNull();
    expect(dupRes.advisoryNote).toContain('đã được sử dụng');
  });

  // 15. manualReviewAll = true: hard daily 3/3 spam cap is still enforced
  it('15. still enforces daily session limit even when manualReviewAll is true', () => {
    const result = engine.evaluate({
      aiData: buildValidAiData(),
      isDuplicateImage: false,
      validSessionsTodayCount: 3,
      submittedAt,
      config: { ...defaultConfig, manualReviewAll: true },
    });

    expect(result.status).toBe(SubmissionStatus.REJECTED);
    expect(result.ruleTriggered).toBe('DAILY_LIMIT_EXCEEDED');
  });
});
