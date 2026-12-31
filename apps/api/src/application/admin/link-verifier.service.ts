import { Injectable, Logger } from '@nestjs/common';
import { LinkVerificationResultDto, Platform } from 'shared';

const ALLOWED_TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
]);

const ALLOWED_FACEBOOK_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
  'www.fb.watch',
]);

@Injectable()
export class LinkVerifierService {
  private readonly logger = new Logger(LinkVerifierService.name);

  async verifyLiveLink(
    rawUrl: string,
    declaredPlatform: Platform,
  ): Promise<LinkVerificationResultDto> {
    const checkedAt = new Date().toISOString();
    let parsed: URL;

    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      return {
        url: rawUrl,
        detectedPlatform: 'OTHER',
        matchesDeclaredPlatform: false,
        channelHandle: null,
        isReachable: false,
        httpStatus: null,
        oembedTitle: null,
        oembedAuthorName: null,
        oembedThumbnailUrl: null,
        note: 'Đường dẫn không đúng định dạng URL hợp lệ.',
        checkedAt,
      };
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        url: rawUrl,
        detectedPlatform: 'OTHER',
        matchesDeclaredPlatform: false,
        channelHandle: null,
        isReachable: false,
        httpStatus: null,
        oembedTitle: null,
        oembedAuthorName: null,
        oembedThumbnailUrl: null,
        note: 'Chỉ hỗ trợ đường dẫn http:// hoặc https://.',
        checkedAt,
      };
    }

    const host = parsed.hostname.toLowerCase();
    const detectedPlatform: LinkVerificationResultDto['detectedPlatform'] =
      ALLOWED_TIKTOK_HOSTS.has(host)
        ? 'TIKTOK'
        : ALLOWED_FACEBOOK_HOSTS.has(host)
          ? 'FACEBOOK'
          : 'OTHER';

    const matchesDeclaredPlatform = detectedPlatform === declaredPlatform;
    const channelHandle = this.extractHandle(parsed, detectedPlatform);

    // SSRF Protection: never perform outbound HTTP requests to non-allowlisted hosts
    if (detectedPlatform === 'OTHER') {
      return {
        url: parsed.toString(),
        detectedPlatform,
        matchesDeclaredPlatform: false,
        channelHandle: null,
        isReachable: false,
        httpStatus: null,
        oembedTitle: null,
        oembedAuthorName: null,
        oembedThumbnailUrl: null,
        note: `Tên miền "${host}" không thuộc hệ thống TikTok hoặc Facebook chính thức.`,
        checkedAt,
      };
    }

    let oembedTitle: string | null = null;
    let oembedAuthorName: string | null = null;
    let oembedThumbnailUrl: string | null = null;
    let httpStatus: number | null = null;
    let isReachable = false;

    // 1. Try public TikTok oEmbed API first (official, free, zero-auth)
    if (detectedPlatform === 'TIKTOK') {
      try {
        const oembedRes = await fetch(
          `https://www.tiktok.com/oembed?url=${encodeURIComponent(parsed.toString())}`,
          {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              'User-Agent': 'LivestreamContestAdminVerifier/1.0',
            },
            signal: AbortSignal.timeout(5000),
          },
        );
        if (oembedRes.ok) {
          const json = (await oembedRes.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          oembedTitle = json.title?.trim() || null;
          oembedAuthorName = json.author_name?.trim() || null;
          oembedThumbnailUrl =
            json.thumbnail_url && json.thumbnail_url.startsWith('https://')
              ? json.thumbnail_url
              : null;
          isReachable = true;
          httpStatus = oembedRes.status;
        }
      } catch (err) {
        this.logger.debug(`TikTok oEmbed fallback: ${String(err)}`);
      }
    }

    // 2. Fallback lightweight HTTP reachability & OpenGraph title probe (only for allowlisted hosts)
    if (!isReachable) {
      try {
        const probeRes = await fetch(parsed.toString(), {
          method: 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(6000),
        });
        httpStatus = probeRes.status;
        isReachable = probeRes.status >= 200 && probeRes.status < 400;

        if (isReachable) {
          const contentType = probeRes.headers.get('content-type') || '';
          if (contentType.includes('text/html')) {
            const html = (await probeRes.text()).slice(0, 40_000);
            const ogTitle =
              this.extractMetaContent(html, 'og:title') ||
              this.extractHtmlTitle(html);
            if (ogTitle && !/^(log in|đăng nhập|tiktok|facebook)$/i.test(ogTitle)) {
              oembedTitle = ogTitle;
            }
            const ogImage = this.extractMetaContent(html, 'og:image');
            if (ogImage && ogImage.startsWith('https://')) {
              oembedThumbnailUrl = ogImage;
            }
          }
        }
      } catch (err) {
        this.logger.debug(`Link reachability probe failed: ${String(err)}`);
      }
    }

    const platformName =
      detectedPlatform === 'TIKTOK' ? 'TikTok' : 'Facebook';
    const declaredName =
      declaredPlatform === Platform.TIKTOK ? 'TikTok' : 'Facebook';

    let note: string;
    if (!matchesDeclaredPlatform) {
      note = `Cảnh báo lệch nền tảng: Link là ${platformName} nhưng bài nộp khai báo ${declaredName}!`;
    } else if (isReachable && (oembedAuthorName || oembedTitle)) {
      note = `Link ${platformName} hợp lệ & phản hồi HTTP ${httpStatus ?? 200}${channelHandle ? ` (${channelHandle})` : ''}. Đã lấy được thông tin xem trước công khai.`;
    } else if (isReachable) {
      note = `Link ${platformName} hợp lệ & truy cập được (HTTP ${httpStatus ?? 200})${channelHandle ? ` (${channelHandle})` : ''}. Nền tảng không trả về số liệu tổng kết qua link — vui lòng đối chiếu với 02 ảnh minh chứng.`;
    } else {
      note = `Link đúng tên miền ${platformName}${channelHandle ? ` (${channelHandle})` : ''}, nhưng nền tảng chặn bot kiểm tra tự động (HTTP ${httpStatus ?? 'timeout'}). Admin có thể bấm "Mở link LIVE" để xem trực tiếp trên trình duyệt.`;
    }

    return {
      url: parsed.toString(),
      detectedPlatform,
      matchesDeclaredPlatform,
      channelHandle,
      isReachable,
      httpStatus,
      oembedTitle,
      oembedAuthorName,
      oembedThumbnailUrl,
      note,
      checkedAt,
    };
  }

  private extractHandle(
    parsed: URL,
    platform: 'TIKTOK' | 'FACEBOOK' | 'OTHER',
  ): string | null {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (platform === 'TIKTOK') {
      const atSeg = segments.find((s) => s.startsWith('@'));
      return atSeg ?? null;
    }
    if (platform === 'FACEBOOK') {
      const first = segments[0];
      if (!first) return null;
      if (
        ['share', 'watch', 'reel', 'videos', 'video.php', 'story.php'].includes(
          first.toLowerCase(),
        )
      ) {
        return null;
      }
      return first;
    }
    return null;
  }

  private extractMetaContent(html: string, property: string): string | null {
    const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      'i',
    );
    const match = html.match(regex);
    return match?.[1] ? this.decodeHtmlEntities(match[1]).trim() : null;
  }

  private extractHtmlTitle(html: string): string | null {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match?.[1] ? this.decodeHtmlEntities(match[1]).trim() : null;
  }

  private decodeHtmlEntities(input: string): string {
    return input
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }
}
