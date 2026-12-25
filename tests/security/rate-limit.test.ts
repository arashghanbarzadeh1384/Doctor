import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/lib/env";
import { consumeRateLimit, setRedisRateLimitAdapter, type RedisRateLimitAdapter } from "@/lib/rate-limit";

function sharedStoreAdapter(store: Map<string, number>): RedisRateLimitAdapter {
  return {
    async consume(key, windowSeconds, _limit, nowSeconds) {
      const bucket = `${key}:${Math.floor(nowSeconds / windowSeconds)}`;
      const hits = (store.get(bucket) || 0) + 1;
      store.set(bucket, hits);
      return hits;
    }
  };
}

describe("distributed rate limiting", () => {
  const originalMemoryFallback = env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK;
  let sharedStore: Map<string, number>;

  beforeEach(() => {
    env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = false;
    sharedStore = new Map();
    setRedisRateLimitAdapter(sharedStoreAdapter(sharedStore));
  });

  afterEach(() => {
    env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = originalMemoryFallback;
    setRedisRateLimitAdapter(null);
    vi.useRealTimers();
  });

  it("allows requests below and at the limit, then blocks the next request", async () => {
    const key = `security-test:${crypto.randomUUID()}`;
    const first = await consumeRateLimit(key, 60, 3);
    const second = await consumeRateLimit(key, 60, 3);
    const third = await consumeRateLimit(key, 60, 3);
    const fourth = await consumeRateLimit(key, 60, 3);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);
    expect(fourth.allowed).toBe(false);
  });

  it("shares the same counter across independent adapter instances", async () => {
    const key = `multi-instance:${crypto.randomUUID()}`;
    const firstInstance = sharedStoreAdapter(sharedStore);
    const secondInstance = sharedStoreAdapter(sharedStore);

    setRedisRateLimitAdapter(firstInstance);
    expect((await consumeRateLimit(key, 60, 2)).allowed).toBe(true);
    setRedisRateLimitAdapter(secondInstance);
    expect((await consumeRateLimit(key, 60, 2)).allowed).toBe(true);
    expect((await consumeRateLimit(key, 60, 2)).allowed).toBe(false);
  });

  it("expires a counter at the next fixed-window boundary", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const key = `expiration:${crypto.randomUUID()}`;

    expect((await consumeRateLimit(key, 60, 1)).allowed).toBe(true);
    expect((await consumeRateLimit(key, 60, 1)).allowed).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect((await consumeRateLimit(key, 60, 1)).allowed).toBe(true);
  });

  it("fails closed when Redis is unavailable unless memory fallback is explicit", async () => {
    setRedisRateLimitAdapter({ consume: async () => { throw new Error("offline"); } });
    env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = false;
    await expect(consumeRateLimit("redis-offline", 60, 2)).rejects.toThrow("RATE_LIMIT_BACKEND_UNAVAILABLE");

    env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK = true;
    expect((await consumeRateLimit("explicit-dev-fallback", 60, 1)).allowed).toBe(true);
  });
});
