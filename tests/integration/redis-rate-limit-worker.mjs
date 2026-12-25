import { createHash } from "node:crypto";
import { createClient } from "redis";

const [key, timestamp, duration] = process.argv.slice(2);
const nowSeconds = Number(timestamp);
const windowSeconds = Number(duration);
if (!process.env.TEST_REDIS_URL || !key || !Number.isInteger(nowSeconds) || !Number.isInteger(windowSeconds)) {
  throw new Error("REDIS_INTEGRATION_ARGUMENTS_INVALID");
}

const client = createClient({ url: process.env.TEST_REDIS_URL, disableOfflineQueue: true });
client.on("error", () => undefined);
try {
  await client.connect();
  const windowIndex = Math.floor(nowSeconds / windowSeconds);
  const hashedKey = createHash("sha256").update(key).digest("hex");
  const redisKey = `clinic-saas:rate-limit:${hashedKey}:${windowIndex}`;
  const hits = await client.eval(
    "local hits = redis.call('INCR', KEYS[1]); if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return hits",
    { keys: [redisKey], arguments: [String(windowSeconds * 1000)] }
  );
  process.stdout.write(String(hits));
} finally {
  await client.quit();
}
