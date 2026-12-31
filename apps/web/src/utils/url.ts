/**
 * Strictly permits only http:// and https:// external links so untrusted
 * javascript:/data:/file: URIs can never be rendered into anchor hrefs.
 */
export function getSafeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
