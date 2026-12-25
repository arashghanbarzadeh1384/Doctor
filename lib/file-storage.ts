import crypto from "node:crypto";
import path from "node:path";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";

const permittedTypes = new Map([
  ["application/pdf", [".pdf"]],
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]]
]);

function safeOriginalName(value: string) {
  if (/[\x00-\x1f\x7f\\/:]/.test(value) || value === "." || value === "..") {
    throw new AppError("INVALID_FILE_NAME", 400);
  }
  const basename = path.basename(value).replace(/[\r\n\\/]/g, "_").trim();
  return basename.slice(0, 160) || "document";
}

export function validateMedicalFile(file: File) {
  const originalName = safeOriginalName(file.name);
  const extension = path.extname(originalName).toLowerCase();
  const allowedExtensions = permittedTypes.get(file.type);
  if (!allowedExtensions || !allowedExtensions.includes(extension)) {
    throw new AppError("INVALID_FILE_TYPE", 400);
  }
  if (!file.size || file.size > env.MAX_MEDICAL_FILE_BYTES) {
    throw new AppError("FILE_SIZE_INVALID", 400);
  }
  return { originalName, extension };
}

function storageRoot() {
  return path.resolve(process.cwd(), env.PRIVATE_UPLOAD_DIR);
}

function resolveStoragePath(storageKey: string) {
  if (!/^[a-f\d]{24}\/[a-f\d-]{36}\.(pdf|jpe?g|png)$/i.test(storageKey)) {
    throw new AppError("INVALID_FILE_PATH", 400);
  }
  const root = storageRoot();
  const target = path.resolve(root, storageKey);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new AppError("INVALID_FILE_PATH", 400);
  }
  return target;
}

export async function persistMedicalFile(tenantId: string, file: File) {
  const { originalName, extension } = validateMedicalFile(file);
  if (!/^[a-f\d]{24}$/i.test(tenantId)) throw new AppError("INVALID_FILE_PATH", 400);
  const content = Buffer.from(await file.arrayBuffer());
  validateMedicalFileContent(file.type, content);
  const storageKey = path.posix.join(tenantId, `${crypto.randomUUID()}${extension}`);
  const target = resolveStoragePath(storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content, { flag: "wx", mode: 0o600 });
  return { storageKey, originalName };
}

export function validateMedicalFileContent(mimeType: string, content: Buffer) {
  const signatures: Record<string, Buffer> = {
    "application/pdf": Buffer.from("%PDF-"),
    "image/png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    "image/jpeg": Buffer.from([0xff, 0xd8, 0xff])
  };
  const signature = signatures[mimeType];
  if (!signature || !content.subarray(0, signature.length).equals(signature)) {
    throw new AppError("FILE_CONTENT_MISMATCH", 400);
  }
}

export async function readMedicalFile(storageKey: string) {
  return readFile(resolveStoragePath(storageKey));
}

export async function removeMedicalFile(storageKey: string) {
  await rm(resolveStoragePath(storageKey), { force: true });
}
