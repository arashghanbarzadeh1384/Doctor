import { connectToDatabase, disconnectFromDatabase } from "@/lib/db";
import { runQueueBatch } from "@/lib/sms-queue";

const intervalMs = Number(process.env.SMS_WORKER_INTERVAL_MS || 5_000);
let stopping = false;

async function run() {
  await connectToDatabase();

  while (!stopping) {
    try {
      await runQueueBatch(100);
    } catch (error) {
      console.error(JSON.stringify({ level: "error", event: "sms_worker_batch_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  await disconnectFromDatabase();
}

function shutdown(signal: string) {
  stopping = true;
  console.info(JSON.stringify({ level: "info", event: "sms_worker_shutdown", signal }));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

run().catch((error) => {
  console.error(JSON.stringify({ level: "fatal", event: "sms_worker_start_failed", error: String(error) }));
  process.exitCode = 1;
});
