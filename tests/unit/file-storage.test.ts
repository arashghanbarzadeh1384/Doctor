import { describe, expect, it } from "vitest";
import { validateMedicalFile } from "@/lib/file-storage";

describe("medical-file validation", () => {
  it("accepts supported medical documents and rejects traversal/type mismatches", () => {
    const valid = new File(["pdf"], "scan.pdf", { type: "application/pdf" });
    expect(validateMedicalFile(valid).originalName).toBe("scan.pdf");

    const invalid = new File(["x"], "../../secret.exe", { type: "application/pdf" });
    expect(() => validateMedicalFile(invalid)).toThrow("INVALID_FILE_NAME");
  });
});
