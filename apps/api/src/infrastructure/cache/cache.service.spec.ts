import { CacheService } from './cache.service';

describe('CacheService single-flight concurrency', () => {
  it('coalesces 25 concurrent cache misses into a single loader execution', async () => {
    const cache = new CacheService();
    let loaderCalls = 0;

    const loader = async () => {
      loaderCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 35));
      return { value: 'fenica-ok', ts: loaderCalls };
    };

    const results = await Promise.all(
      Array.from({ length: 25 }, () => cache.getOrSet('test:sf', 30, loader)),
    );

    expect(loaderCalls).toBe(1);
    expect(results).toHaveLength(25);
    for (const r of results) {
      expect(r).toEqual({ value: 'fenica-ok', ts: 1 });
    }

    // Subsequent read hits L1 immediately without invoking loader
    const second = await cache.getOrSet('test:sf', 30, loader);
    expect(loaderCalls).toBe(1);
    expect(second).toEqual({ value: 'fenica-ok', ts: 1 });

    // Invalidation clears entry
    await cache.del('test:sf');
    const afterInvalidation = await cache.getOrSet('test:sf', 30, loader);
    expect(loaderCalls).toBe(2);
    expect(afterInvalidation).toEqual({ value: 'fenica-ok', ts: 2 });
  });
});
