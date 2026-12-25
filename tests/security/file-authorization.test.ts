import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/auth";
import { GET, DELETE } from "@/app/api/v1/files/[id]/route";
import { POST } from "@/app/api/v1/files/route";

const doubles = vi.hoisted(() => ({
  user: vi.fn(), findFile: vi.fn(), createFile: vi.fn(), patient: vi.fn(), persist: vi.fn(), quota: vi.fn(), read: vi.fn(), remove: vi.fn(), audit: vi.fn()
}));
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/User", () => ({ User: { findById: () => ({ select: () => ({ lean: doubles.user }) }) } }));
vi.mock("@/models/MedicalFile", () => ({ MedicalFile: { findOne: doubles.findFile, create: doubles.createFile, aggregate: () => ({ session: vi.fn().mockResolvedValue([]) }) } }));
vi.mock("@/models/Patient", () => ({ Patient: { findOne: doubles.patient } }));
vi.mock("@/lib/plan-limits", () => ({ withTenantQuotaTransaction: doubles.quota }));
vi.mock("@/lib/file-storage", () => ({ readMedicalFile: doubles.read, removeMedicalFile: doubles.remove, persistMedicalFile: doubles.persist }));
vi.mock("@/lib/audit", () => ({ logAuditEvent: doubles.audit }));

const tenantId = "000000000000000000000101";
const fileId = "000000000000000000000201";
const params = { params: Promise.resolve({ id: fileId }) };
function request(method: string, authenticated = true) {
  const token = signSession({ userId: "000000000000000000000001", tenantId, role: "DOCTOR", permissions: [], tokenVersion: 0 });
  return new NextRequest(`http://localhost/api/v1/files/${fileId}`, { method, headers: authenticated ? { cookie: `session_token=${token}` } : {} });
}

beforeEach(() => {
  vi.resetAllMocks();
  doubles.user.mockResolvedValue({ tenantId, role: "DOCTOR", status: "ACTIVE", sessionVersion: 0 });
  doubles.read.mockResolvedValue(Buffer.from("%PDF-1.7"));
  doubles.quota.mockImplementation(async (_tenantId, _quota, _increment, _current, operation) => operation({}));
});

describe("medical file route authorization (database mocked)", () => {
  function uploadRequest() {
    const body = new FormData();
    body.set("patientId", "000000000000000000000301");
    body.set("file", new File(["%PDF-1.7"], "scan.pdf", { type: "application/pdf" }));
    return new NextRequest("http://localhost/api/v1/files", { method: "POST", headers: request("POST").headers, body });
  }

  it("uploads only after checking patient ownership", async () => {
    doubles.patient.mockResolvedValue({ _id: "000000000000000000000301" });
    doubles.persist.mockResolvedValue({ storageKey: "stored-key", originalName: "scan.pdf" });
    doubles.createFile.mockResolvedValue([{ _id: fileId, originalName: "scan.pdf", mimeType: "application/pdf", size: 8 }]);
    const response = await POST(uploadRequest());
    expect(response.status).toBe(201);
    expect(String(doubles.patient.mock.calls[0][0].tenantId)).toBe(tenantId);
    expect(String(doubles.createFile.mock.calls[0][0][0].tenantId)).toBe(tenantId);
    expect(doubles.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "MEDICAL_FILE_UPLOADED" }));
  });

  it("rejects an upload referencing an inaccessible patient before storing bytes", async () => {
    doubles.patient.mockResolvedValue(null);
    expect((await POST(uploadRequest())).status).toBe(404);
    expect(doubles.persist).not.toHaveBeenCalled();
  });

  it("removes persisted bytes if metadata creation fails", async () => {
    doubles.patient.mockResolvedValue({ _id: "000000000000000000000301" });
    doubles.persist.mockResolvedValue({ storageKey: "stored-key", originalName: "scan.pdf" });
    doubles.createFile.mockRejectedValue(new Error("database unavailable"));
    expect((await POST(uploadRequest())).status).toBe(500);
    expect(doubles.remove).toHaveBeenCalledWith("stored-key");
    expect(doubles.audit).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated upload and download", async () => {
    expect((await POST(request("POST", false))).status).toBe(401);
    expect((await GET(request("GET", false), params)).status).toBe(401);
    expect(doubles.findFile).not.toHaveBeenCalled();
  });

  it("rejects patient privilege escalation for upload and deletion", async () => {
    doubles.user.mockResolvedValue({ tenantId, role: "PATIENT", permissions: ["emr:write"], status: "ACTIVE", sessionVersion: 0 });
    expect((await POST(request("POST"))).status).toBe(403);
    expect((await DELETE(request("DELETE"), params)).status).toBe(403);
    expect(doubles.remove).not.toHaveBeenCalled();
  });

  it("scopes both download and deletion to tenant and active status", async () => {
    doubles.findFile.mockResolvedValue(null);
    expect((await GET(request("GET"), params)).status).toBe(404);
    expect((await DELETE(request("DELETE"), params)).status).toBe(404);
    for (const [filter] of doubles.findFile.mock.calls) {
      expect(String(filter.tenantId)).toBe(tenantId);
      expect(String(filter._id)).toBe(fileId);
      expect(filter.status).toBe("ACTIVE");
    }
    expect(doubles.read).not.toHaveBeenCalled();
    expect(doubles.remove).not.toHaveBeenCalled();
  });

  it("downloads an authorized Persian-named file and audits access", async () => {
    doubles.findFile.mockResolvedValue({ _id: fileId, storageKey: "key", mimeType: "application/pdf", originalName: "پرونده.pdf" });
    const response = await GET(request("GET"), params);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toContain(encodeURIComponent("پرونده.pdf"));
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("%PDF-1.7");
    expect(doubles.audit).toHaveBeenCalledWith(expect.objectContaining({ tenantId, action: "MEDICAL_FILE_DOWNLOADED" }));
  });
});
