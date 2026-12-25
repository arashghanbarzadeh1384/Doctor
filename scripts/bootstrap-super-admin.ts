import nextEnv from "@next/env";
import { createRequire } from "node:module";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { superAdminBootstrapSchema } from "../lib/validation";

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const require = createRequire(import.meta.url);

type BootstrapInput = { name: string; email: string; phone: string; password: string };

function readHidden(prompt: string): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    return Promise.reject(new Error("این فرمان باید در یک ترمینال تعاملی اجرا شود."));
  }

  return new Promise((resolve, reject) => {
    let value = "";
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    const finish = (error?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: Buffer | string) => {
      const input = chunk.toString("utf8");
      for (const character of input) {
        if (character === "\u0003") return finish(new Error("فرمان لغو شد."));
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u007f" || character === "\b") {
          if (value.length) {
            value = Array.from(value).slice(0, -1).join("");
            stdout.write("\b \b");
          }
          continue;
        }
        if (character >= " ") {
          value += character;
          stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
  });
}

async function promptForInput(): Promise<BootstrapInput> {
  if (!stdin.isTTY) throw new Error("فرمان admin:bootstrap را در یک پنجرهٔ تعاملی PowerShell اجرا کنید.");
  const readline = createInterface({ input: stdin, output: stdout });
  let name = "";
  let email = "";
  let phone = "";
  try {
    name = await readline.question("نام و نام خانوادگی سوپرادمین: ");
    email = await readline.question("ایمیل سوپرادمین: ");
    phone = await readline.question("شمارهٔ تماس: ");
  } finally {
    readline.close();
  }

  const password = await readHidden("رمز قوی (حداقل ۱۲ نویسه؛ هنگام تایپ نمایش داده نمی‌شود): ");
  const confirmation = await readHidden("تکرار رمز: ");
  if (password !== confirmation) throw new Error("تکرار رمز با رمز واردشده یکسان نیست.");

  const parsed = superAdminBootstrapSchema.safeParse({ name, email, phone, password });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "اطلاعات واردشده معتبر نیست.");
  return parsed.data;
}

async function main() {
  const input = await promptForInput();
  const [{ connectToDatabase, disconnectFromDatabase, mongoose }, { hashPassword }, { rolePermissions }] = await Promise.all([
    import("../lib/db"),
    import("../lib/auth"),
    import("../lib/tenant")
  ]);
  const { User } = require("../models/User.ts") as typeof import("../models/User");

  await connectToDatabase();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const existing = await User.countDocuments({ role: "SUPER_ADMIN" }).session(session);
      if (existing) throw new Error("یک حساب سوپرادمین از قبل وجود دارد؛ ساخت اولیه مجاز نیست.");

      await mongoose.connection.collection("platformBootstrapLocks").insertOne(
        { _id: new mongoose.Types.ObjectId("000000000000000000000001"), createdAt: new Date(), purpose: "initial-super-admin-v1" },
        { session }
      );

      await User.create([{
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
        role: "SUPER_ADMIN",
        permissions: rolePermissions.SUPER_ADMIN,
        status: "ACTIVE",
        sessionVersion: 0
      }], { session });
    });
    stdout.write(`حساب سوپرادمین ${input.email} با موفقیت ساخته شد. ورود: http://localhost:3000/admin/login\n`);
  } finally {
    await session.endSession();
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "ساخت حساب انجام نشد.";
  console.error(`ساخت سوپرادمین ناموفق بود: ${message}`);
  process.exitCode = 1;
});
