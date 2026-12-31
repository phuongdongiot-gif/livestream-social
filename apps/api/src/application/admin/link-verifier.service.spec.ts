import { Platform } from 'shared';
import { LinkVerifierService } from './link-verifier.service';

describe('LinkVerifierService (SSRF & Platform Guard)', () => {
  const service = new LinkVerifierService();
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('1. blocks SSRF loopback IP (http://127.0.0.1:4000) without making any outbound request', async () => {
    const res = await service.verifyLiveLink(
      'http://127.0.0.1:4000/api/health',
      Platform.TIKTOK,
    );

    expect(res.detectedPlatform).toBe('OTHER');
    expect(res.matchesDeclaredPlatform).toBe(false);
    expect(res.isReachable).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('2. blocks cloud metadata SSRF (http://169.254.169.254) without outbound request', async () => {
    const res = await service.verifyLiveLink(
      'http://169.254.169.254/latest/meta-data/',
      Platform.FACEBOOK,
    );

    expect(res.detectedPlatform).toBe('OTHER');
    expect(res.isReachable).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('3. blocks javascript: XSS URLs safely', async () => {
    const res = await service.verifyLiveLink(
      'javascript:alert(document.cookie)',
      Platform.TIKTOK,
    );

    expect(res.detectedPlatform).toBe('OTHER');
    expect(res.isReachable).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('4. blocks arbitrary third-party domains outside TikTok/Facebook allowlist', async () => {
    const res = await service.verifyLiveLink(
      'https://evil.example.com/@fake/live',
      Platform.TIKTOK,
    );

    expect(res.detectedPlatform).toBe('OTHER');
    expect(res.matchesDeclaredPlatform).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('5. flags platform mismatch when Facebook URL is submitted under TIKTOK', async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'text/html' }),
      text: async () =>
        '<html><head><meta property="og:title" content="Demo Live Page"></head></html>',
    } as unknown as Response);

    const res = await service.verifyLiveLink(
      'https://www.facebook.com/myshop/videos/123456',
      Platform.TIKTOK,
    );

    expect(res.detectedPlatform).toBe('FACEBOOK');
    expect(res.matchesDeclaredPlatform).toBe(false);
    expect(res.channelHandle).toBe('myshop');
    expect(res.note).toContain('lệch nền tảng');
  });

  it('6. parses TikTok oEmbed preview and @handle cleanly when reachable', async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        title: 'Mega Live Du An 2026',
        author_name: 'Sale Pro',
        thumbnail_url: 'https://p16-sign.tiktokcdn.com/thumb.jpg',
      }),
    } as unknown as Response);

    const res = await service.verifyLiveLink(
      'https://www.tiktok.com/@salepro99/live',
      Platform.TIKTOK,
    );

    expect(res.detectedPlatform).toBe('TIKTOK');
    expect(res.matchesDeclaredPlatform).toBe(true);
    expect(res.channelHandle).toBe('@salepro99');
    expect(res.isReachable).toBe(true);
    expect(res.oembedAuthorName).toBe('Sale Pro');
    expect(res.oembedTitle).toBe('Mega Live Du An 2026');
  });
});
