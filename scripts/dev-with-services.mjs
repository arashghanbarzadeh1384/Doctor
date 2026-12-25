import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const composeFile = "docker-compose.test.yml";

function runDocker(args, description) {
  const result = spawnSync("docker", args, {
    cwd: projectRoot,
    encoding: "utf8",
    windowsHide: true,
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) {
    throw new Error(`${description} failed: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${description} failed with exit code ${result.status}.`);
  }

  return result.stdout.trim();
}

try {
  console.log("Starting MongoDB and Redis test services...");
  runDocker(["compose", "-f", composeFile, "up", "-d", "--wait"], "Docker Compose startup");

  console.log("Checking that MongoDB is a writable replica-set primary...");
  const mongoStatus = runDocker(
    ["compose", "-f", composeFile, "exec", "-T", "mongo-test", "mongosh", "--quiet", "--eval", "db.hello().isWritablePrimary"],
    "MongoDB primary check",
  );
  if (!mongoStatus.split(/\s+/).includes("true")) {
    throw new Error(`MongoDB did not report a writable primary. Output: ${mongoStatus || "(empty)"}`);
  }

  console.log("Checking Redis...");
  const redisStatus = runDocker(
    ["compose", "-f", composeFile, "exec", "-T", "redis-test", "redis-cli", "ping"],
    "Redis health check",
  );
  if (!redisStatus.split(/\s+/).includes("PONG")) {
    throw new Error(`Redis did not respond with PONG. Output: ${redisStatus || "(empty)"}`);
  }

  console.log("MongoDB and Redis are ready. Starting Next.js...");
  const nextCli = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");
  const next = spawn(process.execPath, [nextCli, "dev"], {
    cwd: projectRoot,
    stdio: "inherit",
    windowsHide: false,
  });

  next.on("error", (error) => {
    console.error(`Could not start Next.js: ${error.message}`);
    process.exitCode = 1;
  });
  next.on("exit", (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exitCode = code ?? 1;
  });
} catch (error) {
  console.error(`\nDevelopment environment startup failed. ${error.message}`);
  console.error("Make sure Docker Desktop is running, then retry: npm run dev");
  process.exitCode = 1;
}
