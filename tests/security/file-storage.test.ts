import { afterEach, describe, expect, it } from "vitest";
import { env } from "@/lib/env";
import { persistMedicalFile, readMedicalFile, removeMedicalFile, validateMedicalFile, validateMedicalFileContent } from "@/lib/file-storage";

const createdKeys: string[] = [];

afterEach(async () => {
  await Promise.all(createdKeys.splice(0).map(removeMedicalFile));
});

describe("private medical storage", () => {
  it("persists and reads bytes with a tenant-prefixed generated key", async () => {
    const content = "%PDF-1.7\n%%EOF";
    const stored = await persistMedicalFile("000000000000000000000101", new File([content], "پرونده.pdf", { type: "application/pdf" }));
    createdKeys.push(stored.storageKey);
    expect(stored.storageKey).toMatch(/^000000000000000000000101\/[\da-f-]+\.pdf$/);
    expect((await readMedicalFile(stored.storageKey)).toString()).toBe(content);
    await removeMedicalFile(stored.storageKey);
    await expect(readMedicalFile(stored.storageKey)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it.each(["../scan.pdf", "..\\scan.pdf", "C:\\scan.pdf", "scan\r\n.pdf", "scan\0.pdf"])("rejects unsafe filename %s", (name) => {
    expect(() => validateMedicalFile(new File(["%PDF-"], name, { type: "application/pdf" }))).toThrow("INVALID_FILE_NAME");
  });

  it.each(["../secret", "/etc/passwd", "C:\\secret", "tenant/../../secret", "000000000000000000000101/../secret"])("rejects unsafe read/delete key %s", async (key) => {
    await expect(readMedicalFile(key)).rejects.toThrow("INVALID_FILE_PATH");
    await expect(removeMedicalFile(key)).rejects.toThrow("INVALID_FILE_PATH");
  });

  it("rejects forged MIME, empty files, extension mismatches and oversize uploads", async () => {
    await expect(persistMedicalFile("000000000000000000000101", new File(["<script>alert(1)</script>"], "scan.pdf", { type: "application/pdf" }))).rejects.toThrow("FILE_CONTENT_MISMATCH");
    expect(() => validateMedicalFile(new File([], "scan.pdf", { type: "application/pdf" }))).toThrow("FILE_SIZE_INVALID");
    expect(() => validateMedicalFile(new File(["bytes"], "scan.exe", { type: "application/pdf" }))).toThrow("INVALID_FILE_TYPE");
    expect(() => validateMedicalFile(new File([new Uint8Array(env.MAX_MEDICAL_FILE_BYTES + 1)], "scan.pdf", { type: "application/pdf" }))).toThrow("FILE_SIZE_INVALID");
  });

  it("checks image signatures against their claimed MIME", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    expect(() => validateMedicalFileContent("image/png", png)).not.toThrow();
    expect(() => validateMedicalFileContent("image/jpeg", jpeg)).not.toThrow();
    expect(() => validateMedicalFileContent("image/jpeg", png)).toThrow("FILE_CONTENT_MISMATCH");
  });
});
