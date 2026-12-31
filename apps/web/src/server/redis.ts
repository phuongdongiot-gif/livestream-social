const KEY_PREFIX = 'lm:';

async function upstashCommand(args: Array<string | number>): Promise<unknown> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!baseUrl || !token) return null;

  try {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: unknown };
    return json.result ?? null;
  } catch {
    return null;
  }
}

async function deleteByPrefix(prefix: string): Promise<void> {
  let cursor = '0';
  for (let i = 0; i < 8; i++) {
    const res = (await upstashCommand([
      'SCAN',
      cursor,
      'MATCH',
      `${KEY_PREFIX}${prefix}*`,
      'COUNT',
      100,
    ])) as [string, string[]] | null;
    if (!Array.isArray(res) || res.length < 2) break;
    const [nextCursor, keys] = res;
    if (Array.isArray(keys) && keys.length > 0) {
      await upstashCommand(['DEL', ...keys]);
    }
    cursor = String(nextCursor);
    if (cursor === '0') break;
  }
}

/**
 * Synchronously invalidates Upstash Redis keys shared with the NestJS backend
 * so Vercel & Local PC never show stale Leaderboard, Overview, or Config data.
 */
export async function invalidateSharedRedisCaches(scopes: {
  leaderboard?: boolean;
  adminOverview?: boolean;
  contestConfig?: boolean;
}): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  if (scopes.leaderboard) tasks.push(deleteByPrefix('lb:'));
  if (scopes.adminOverview) tasks.push(deleteByPrefix('admin:overview:'));
  if (scopes.contestConfig) tasks.push(upstashCommand(['DEL', `${KEY_PREFIX}config:default`]));
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}
