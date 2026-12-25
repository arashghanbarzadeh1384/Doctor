import { createHash } from "node:crypto";
import { createClient, type RedisClientType } from "redis";
import { env } from "@/lib/env";

export type LimitResult = {
  limit: number;
  remaining: number;
  resetAt: number;
  allowed: boolean;
};

type BucketState = {
  hits: number;
  resetAt: number;
};

export type RedisRateLimitAdapter = {
  consume: (key: string, windowSeconds: number, limit: number, nowSeconds: number) => Promise<number>;
};

const memoryBuckets = new Map<string, BucketState>();
const memoryBucketLimit = 10_000;
const windowSecondsDefault = 60;
const redisScript = `
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return hits
`;

let redisAdapter: RedisRateLimitAdapter | null = null;
let redisClient: RedisClientType | null = null;
let redisClientPromise: Promise<RedisClientType> | null = null;

export function setRedisRateLimitAdapter(adapter: RedisRateLimitAdapter | null) {
  redisAdapter = adapter;
}

export function createRedisRateLimitAdapter(client: RedisClientType): RedisRateLimitAdapter {
  return {
    async consume(key, windowSeconds, _limit, nowSeconds) {
      const windowIndex = Math.floor(nowSeconds / windowSeconds);
      const hashedKey = createHash("sha256").update(key).digest("hex");
      const redisKey = `clinic-saas:rate-limit:${hashedKey}:${windowIndex}`;
      const hits = await client.eval(redisScript, {
        keys: [redisKey],
        arguments: [String(windowSeconds * 1000)]
      });
      return Number(hits);
    }
  };
}

async function getRedisAdapter(): Promise<RedisRateLimitAdapter> {
  if (redisAdapter) return redisAdapter;
  if (!env.REDIS_URL) throw new Error("RATE_LIMIT_BACKEND_UNAVAILABLE");

  if (redisClient && !redisClient.isOpen) {
    redisClient = null;
    redisClientPromise = null;
  }

  if (!redisClientPromise) {
    const client = createClient({
      url: env.REDIS_URL,
      disableOfflineQueue: true,
      socket: {
        connectTimeout: 3_000,
        reconnectStrategy: (retries) => retries > 2 ? false : Math.min(100 * 2 ** retries, 1_000)
      }
    });
    client.on("error", () => undefined);
    redisClient = client;
    redisClientPromise = client.connect().then(() => client).catch(async () => {
      if (redisClient === client) redisClient = null;
      redisClientPromise = null;
      if (client.isOpen) client.destroy();
      throw new Error("RATE_LIMIT_BACKEND_UNAVAILABLE");
    });
  }

  try {
    const client = await redisClientPromise;
    return createRedisRateLimitAdapter(client);
  } catch {
    throw new Error("RATE_LIMIT_BACKEND_UNAVAILABLE");
  }
}

function consumeMemoryRateLimit(key: string, windowSeconds: number, limit: number, nowSeconds: number) {
  const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
  const resetAt = windowStart + windowSeconds;
  let state = memoryBuckets.get(key);

  if (!state || state.resetAt <= nowSeconds) {
    if (memoryBuckets.size >= memoryBucketLimit) {
      for (const [bucketKey, bucket] of memoryBuckets) {
        if (bucket.resetAt <= nowSeconds) memoryBuckets.delete(bucketKey);
      }
      while (memoryBuckets.size >= memoryBucketLimit) {
        const oldestKey = memoryBuckets.keys().next().value;
        if (!oldestKey) break;
        memoryBuckets.delete(oldestKey);
      }
    }
    state = { hits: 0, resetAt };
    memoryBuckets.set(key, state);
  }

  state.hits += 1;
  return state.hits;
}

export async function consumeRateLimit(
  key: string,
  windowSeconds = windowSecondsDefault,
  limit = env.RATE_LIMIT_REDIS_FALLBACK_MAX
): Promise<LimitResult> {
  if (!Number.isInteger(windowSeconds) || windowSeconds <= 0 || !Number.isInteger(limit) || limit <= 0) {
    throw new TypeError("RATE_LIMIT_CONFIGURATION_INVALID");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  let hits: number;

  try {
    const adapter = await getRedisAdapter();
    hits = await adapter.consume(key, windowSeconds, limit, nowSeconds);
  } catch {
    if (!env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK) {
      throw new Error("RATE_LIMIT_BACKEND_UNAVAILABLE");
    }
    hits = consumeMemoryRateLimit(key, windowSeconds, limit, nowSeconds);
  }

  const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
  return {
    limit,
    remaining: Math.max(0, limit - hits),
    resetAt: windowStart + windowSeconds,
    allowed: hits <= limit
  };
}
