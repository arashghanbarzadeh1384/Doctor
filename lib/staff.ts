import { trusted } from "mongoose";
import { AppError } from "@/lib/errors";

export function staffRoleFilter() {
  return trusted({ $in: ["RECEPTIONIST", "ACCOUNTANT"] });
}

export function staffWriteError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    throw new AppError("STAFF_CONTACT_EXISTS", 409);
  }
  throw error;
}

export async function staffRequestBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("INVALID_PAYLOAD", 400);
  }
}
