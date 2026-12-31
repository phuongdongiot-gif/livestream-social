import { GoogleGenAI, Type } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  Optional,
} from '@nestjs/common';
import sharp from 'sharp';
import { AiExtractedData, aiExtractedDataSchema } from 'shared';
import { MonitoringService } from '../../application/monitoring/monitoring.service';
import type {
  AiVisionPort,
  AnalyzeLivestreamPortInput,
} from '../../domain/ports/ai-vision.port';

export type AnalyzeLivestreamInput = AnalyzeLivestreamPortInput;

@Injectable()
export class AiVisionService implements AiVisionPort {
  private readonly logger = new Logger(AiVisionService.name);

  constructor(
    @Optional() private readonly monitoringService?: MonitoringService,
  ) {}

  async analyzeLivestreamProofs(
    input: AnalyzeLivestreamInput,
  ): Promise<AiExtractedData> {
    const startedAt = Date.now();
    const isMock = process.env.MOCK_AI === 'true';
    if (isMock) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          'SECURITY BLOCK: MOCK_AI=true is forbidden when NODE_ENV=production',
        );
        throw new InternalServerErrorException(
          'Cấu hình AI Vision không hợp lệ trên môi trường Production.',
        );
      }
      const mockResult = this.generateMockResponse(input);
      this.logger.log(
        `[Task:AI-Mock] scenario=${input.mockScenario || 'valid'} platform=${input.declaredPlatform} dur=${mockResult.duration_minutes}m views=${mockResult.views_count} (${Date.now() - startedAt}ms)`,
      );
      await this.monitoringService?.recordAiUsage({
        model: 'mock-ai',
        isMock: true,
        success: true,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs: Date.now() - startedAt,
        userId: input.userId ?? null,
        platform: input.declaredPlatform,
      });
      return mockResult;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      await this.monitoringService?.recordAiUsage({
        model: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
        isMock: false,
        success: false,
        errorMessage: 'GEMINI_API_KEY chưa được cấu hình khi MOCK_AI=false',
        latencyMs: Date.now() - startedAt,
        userId: input.userId ?? null,
        platform: input.declaredPlatform,
      });
      throw new InternalServerErrorException(
        'GEMINI_API_KEY chưa được cấu hình khi MOCK_AI=false',
      );
    }

    const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
    const ai = new GoogleGenAI({ apiKey });

    const keywordsText =
      input.projectKeywords.length > 0
        ? input.projectKeywords.join(', ')
        : 'Livestream Contest, Dự án';

    const systemInstruction = `Bạn là chuyên gia thẩm định minh chứng cuộc thi Livestream Facebook & TikTok tại Việt Nam (múi giờ Asia/Ho_Chi_Minh, UTC+7).
Bạn sẽ nhận 2 hình ảnh:
- Ảnh 1 (inLiveImage): Ảnh chụp màn hình lúc đang phát LIVE. Kiểm tra xem có phải màn hình đang phát LIVE thật và có hiển thị nội dung (content/tiêu đề LIVE), bình luận ghim, #hashtag hoặc thông tin về dự án liên quan đến các từ khóa: [${keywordsText}] hay không (KHÔNG bắt buộc phải chèn banner đồ họa).
- Ảnh 2 (summaryImage): Ảnh chụp màn hình báo cáo tổng kết ngay sau khi kết thúc 01 phiên LIVE (TikTok LIVE End Summary / LIVE videos hoặc Facebook Live Summary / Insights của 1 video LIVE).

QUY TẮC TRÍCH XUẤT SỐ LIỆU CHÍNH XÁC:
1. Quy đổi đơn vị viết tắt sang số nguyên:
   - Lượt xem / tương tác: "9.2K" = 9200, "73.3K" = 73300, "1,5 Tr" / "1.5M" = 1500000.
   - Thời lượng (duration_minutes): "12h" = 720, "1h 35m" / "1g 35p" / "01:35:00" = 95, "45m" = 45.
2. Tổng tương tác (interactions_count): Cộng tổng Lượt thích/Tim (Likes) + Bình luận (Comments/Viewers who commented) + Chia sẻ (Shares). KHÔNG cộng Lượt xem hay Kim cương (Diamonds) vào tương tác.
3. Phát hiện ảnh không hợp lệ:
   - Nếu Ảnh 2 KHÔNG PHẢI màn hình báo cáo/thống kê LIVE của TikTok hay Facebook (ví dụ ảnh minh họa, ảnh hoạt hình, ảnh chụp thường không có số liệu LIVE): đặt platform_detected="UNKNOWN", duration_minutes=0, views_count=0, interactions_count=0, has_project_branding=false, confidence_score=0.1, notes="Ảnh báo cáo không phải màn hình tổng kết phiên LIVE hợp lệ.".
   - Nếu Ảnh 2 là màn hình tổng hợp nhiều ngày (ví dụ "Overview", "Last 7 days", "Last 28 days", "Last 60 days", "7 ngày qua", "28 ngày qua", "60 ngày qua") thay vì báo cáo của 01 phiên LIVE đơn lẻ: vẫn trích xuất đúng các số nhìn thấy để Admin đối chiếu, đặt live_ended_at_iso theo ngày kết thúc ghi trên ảnh (nếu có), hạ confidence_score <= 0.55 và ghi rõ cảnh báo trong notes.
   - Nếu nền tảng trên ảnh KHÁC với nền tảng người chơi khai báo (VD khai báo Facebook nhưng ảnh là TikTok): đặt đúng platform_detected theo ảnh thật, hạ confidence_score <= 0.65 và ghi rõ trong notes.
4. Thời điểm kết thúc (live_ended_at_iso): Trả định dạng ISO-8601 có múi giờ +07:00. Nếu trên ảnh có ghi ngày/giờ thì trích xuất chính xác; nếu là báo cáo 1 phiên LIVE hợp lệ nhưng màn hình không hiển thị ngày/giờ cụ thể thì lấy theo thời điểm hiện tại được cung cấp và ghi chú rõ trong notes.
5. Đánh giá gian lận:
   - tampering_suspicion_score (0.0 đến 1.0): mức độ nghi ngờ ảnh bị photoshop/chỉnh sửa số liệu/sai font.
   - confidence_score (0.0 đến 1.0): độ tự tin tổng thể khi đọc số liệu và xác minh minh chứng.
   - notes: nhận xét ngắn gọn, rõ ràng bằng tiếng Việt.
Chỉ trả về JSON hợp lệ theo schema quy định.`;

    try {
      // Cost-saving optimization: downscale high-res phone screenshots to max 1280px JPEG
      // before sending to Gemini Vision (preserves sharp text while cutting vision token cost ~40-60%)
      const [optInLive, optSummary] = await Promise.all([
        this.optimizeForVision(input.inLiveBuffer, input.inLiveMimeType),
        this.optimizeForVision(input.summaryBuffer, input.summaryMimeType),
      ]);

      this.logger.log(
        `[Task:GeminiVision] Calling model=${model} platform=${input.declaredPlatform} img1=${Math.round(optInLive.buffer.length / 1024)}KB img2=${Math.round(optSummary.buffer.length / 1024)}KB`,
      );

      const abortController = new AbortController();
      const timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS || 45_000);
      const timer = setTimeout(() => abortController.abort(), timeoutMs);

      let response;
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Nền tảng người chơi khai báo: ${input.declaredPlatform}. Thời điểm hiện tại (UTC): ${(input.referenceTime ?? new Date()).toISOString()}. Hãy phân tích Ảnh 1 (đang LIVE) và Ảnh 2 (báo cáo tổng kết).`,
                },
                {
                  inlineData: {
                    mimeType: optInLive.mimeType,
                    data: optInLive.buffer.toString('base64'),
                  },
                },
                {
                  inlineData: {
                    mimeType: optSummary.mimeType,
                    data: optSummary.buffer.toString('base64'),
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: abortController.signal,
            systemInstruction,
            temperature: 0.1,
            thinkingConfig: {
              thinkingBudget: 0,
            },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                platform_detected: {
                  type: Type.STRING,
                  enum: ['FACEBOOK', 'TIKTOK', 'UNKNOWN'],
                },
                duration_minutes: { type: Type.NUMBER },
                views_count: { type: Type.NUMBER },
                interactions_count: { type: Type.NUMBER },
                live_ended_at_iso: { type: Type.STRING },
                has_project_branding: { type: Type.BOOLEAN },
                tampering_suspicion_score: { type: Type.NUMBER },
                confidence_score: { type: Type.NUMBER },
                notes: { type: Type.STRING },
              },
              required: [
                'platform_detected',
                'duration_minutes',
                'views_count',
                'interactions_count',
                'live_ended_at_iso',
                'has_project_branding',
                'tampering_suspicion_score',
                'confidence_score',
                'notes',
              ],
            },
          },
        });
      } finally {
        clearTimeout(timer);
      }

      const rawText = response.text;
      if (!rawText) {
        throw new Error('Gemini returned empty response');
      }

      const parsedJson = JSON.parse(rawText);
      const validated = aiExtractedDataSchema.parse(parsedJson);

      const usage = response.usageMetadata;
      const promptTokens = usage?.promptTokenCount ?? 0;
      const completionTokens = usage?.candidatesTokenCount ?? 0;
      const totalTokens =
        usage?.totalTokenCount ?? promptTokens + completionTokens;

      const latencyMs = Date.now() - startedAt;
      this.logger.log(
        `[Task:GeminiVision] Done (${latencyMs}ms) tokens=${totalTokens}(in:${promptTokens}/out:${completionTokens}) dur=${Math.round(validated.duration_minutes)}m views=${Math.round(validated.views_count)} inter=${Math.round(validated.interactions_count)} conf=${Math.round(validated.confidence_score * 100)}% tamper=${Math.round(validated.tampering_suspicion_score * 100)}% brand=${validated.has_project_branding}`,
      );

      await this.monitoringService?.recordAiUsage({
        model,
        isMock: false,
        success: true,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs,
        userId: input.userId ?? null,
        platform: input.declaredPlatform,
      });

      return validated;
    } catch (error) {
      this.logger.error('Gemini AI Vision analysis failed', error);
      const errMsg =
        error instanceof Error ? error.message : String(error);
      await this.monitoringService?.recordAiUsage({
        model,
        isMock: false,
        success: false,
        errorMessage: errMsg,
        latencyMs: Date.now() - startedAt,
        userId: input.userId ?? null,
        platform: input.declaredPlatform,
      });
      const isAborted =
        error instanceof Error &&
        (error.name === 'AbortError' ||
          error.message.toLowerCase().includes('aborted'));
      throw new InternalServerErrorException(
        isAborted
          ? 'Google Gemini AI phản hồi quá lâu (>45 giây). Vui lòng bấm thử lại.'
          : 'Không thể phân tích ảnh bằng AI Vision. Vui lòng thử lại.',
      );
    }
  }

  private async optimizeForVision(
    buffer: Buffer,
    fallbackMimeType: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    try {
      const resized = await sharp(buffer)
        .rotate()
        .resize({
          width: 1280,
          height: 1280,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer();
      return { buffer: resized, mimeType: 'image/jpeg' };
    } catch {
      return { buffer, mimeType: fallbackMimeType };
    }
  }

  private generateMockResponse(input: AnalyzeLivestreamInput): AiExtractedData {
    const now = input.referenceTime ?? new Date();
    const scenario = (input.mockScenario || 'valid').toLowerCase().trim();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();

    const base: AiExtractedData = {
      platform_detected: input.declaredPlatform,
      duration_minutes: 125,
      views_count: 14850,
      interactions_count: 1920,
      live_ended_at_iso: twoHoursAgo,
      has_project_branding: true,
      tampering_suspicion_score: 0.08,
      confidence_score: 0.95,
      notes:
        'AI xác nhận phiên LIVE hợp lệ, số liệu và nội dung / #hashtag dự án rõ ràng.',
    };

    switch (scenario) {
      case 'short_duration':
        return {
          ...base,
          duration_minutes: 75,
          views_count: 4200,
          interactions_count: 350,
          notes: 'Thời lượng phiên LIVE đọc được là 75 phút (< 90 phút).',
        };
      case 'low_confidence':
        return {
          ...base,
          duration_minutes: 110,
          views_count: 6800,
          interactions_count: 540,
          confidence_score: 0.62,
          notes: 'Ảnh tổng kết bị mờ ở khu vực lượt xem, độ tin cậy AI thấp (62%).',
        };
      case 'tampered':
        return {
          ...base,
          duration_minutes: 140,
          views_count: 99500,
          interactions_count: 12500,
          tampering_suspicion_score: 0.84,
          confidence_score: 0.88,
          notes: 'Phát hiện bất thường pixel và font chữ ở phần số liệu lượt xem.',
        };
      case 'no_branding':
        return {
          ...base,
          has_project_branding: false,
          notes:
            'Không phát hiện nội dung hoặc #hashtag dự án trong ảnh đang LIVE.',
        };
      case 'expired_24h':
        return {
          ...base,
          live_ended_at_iso: new Date(
            now.getTime() - 26 * 60 * 60 * 1000,
          ).toISOString(),
          notes: 'Phiên LIVE đã kết thúc cách đây 26 giờ (vượt quá 24 giờ).',
        };
      case 'future_time':
        return {
          ...base,
          live_ended_at_iso: new Date(
            now.getTime() + 2 * 60 * 60 * 1000,
          ).toISOString(),
          notes: 'Thời điểm kết thúc trên ảnh báo cáo nằm ở tương lai.',
        };
      case 'valid':
      default:
        return base;
    }
  }
}
