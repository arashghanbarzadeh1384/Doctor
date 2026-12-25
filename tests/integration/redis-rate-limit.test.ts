import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createClient } from "redis";
import { createRedisRateLimitAdapter } from "@/lib/rate-limit";

const redisUrl = process.env.TEST_REDIS_URL;
const redisAvailable = Boolean(redisUrl);
if (!redisAvailable) {
  throw new Error("TEST_REDIS_URL is required. Start docker-compose.test.yml and configure its Redis endpoint.");
}
const clientOne = redisAvailable ? createClient({ url: redisUrl }) : null;
const clientTwo = redisAvailable ? createClient({ url: redisUrl }) : null;
const runFile = promisify(execFile);
const workerPath = fileURLToPath(new URL("./redis-rate-limit-worker.mjs", import.meta.url));

describe("Redis distributed rate-limit integration", () => {
  beforeAll(async () => {
    await Promise.all([clientOne!.connect(), clientTwo!.connect()]);
  });

  afterAll(async () => {
    await Promise.all([clientOne!.quit(), clientTwo!.quit()]);
  });

  it("shares an atomic limit between independent Redis clients", async () => {
    const key = `integration:${randomUUID()}`;
    const nowSeconds = 1_800_000_000;
    const first = createRedisRateLimitAdapter(clientOne!);
    const second = createRedisRateLimitAdapter(clientTwo!);

    expect(await first.consume(key, 60, 2, nowSeconds)).toBe(1);
    expect(await second.consume(key, 60, 2, nowSeconds)).toBe(2);
    expect(await first.consume(key, 60, 2, nowSeconds)).toBe(3);
  });

  it("shares the counter with a separate Node.js process", async () => {
    const key = `process:${randomUUID()}`;
    const nowSeconds = 1_800_000_120;
    const adapter = createRedisRateLimitAdapter(clientOne!);

    expect(await adapter.consume(key, 60, 2, nowSeconds)).toBe(1);
    const child = await runFile(process.execPath, [workerPath, key, String(nowSeconds), "60"], {
      env: process.env,
      windowsHide: true
    });
    expect(child.stdout.trim()).toBe("2");
    expect(await adapter.consume(key, 60, 2, nowSeconds)).toBe(3);
  });

  it("expires rate-limit keys after their configured TTL", async () => {
    const key = `expiration:${randomUUID()}`;
    const adapter = createRedisRateLimitAdapter(clientOne!);
    const nowSeconds = 1_800_000_060;

    expect(await adapter.consume(key, 1, 1, nowSeconds)).toBe(1);
    const redisKey = `clinic-saas:rate-limit:${createHash("sha256").update(key).digest("hex")}:${nowSeconds}`;
    expect(await clientOne!.exists(redisKey)).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 1_100));
    expect(await clientOne!.exists(redisKey)).toBe(0);
    expect(await adapter.consume(key, 1, 1, nowSeconds + 1)).toBe(1);
  });
});
