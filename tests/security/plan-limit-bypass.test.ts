import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/auth";
import { POST } from "@/app/api/v1/patients/route";
import { AppError } from "@/lib/errors";

const doubles = vi.hoisted(() => ({ user: vi.fn(), create: vi.fn(), quotaTransaction: vi.fn() }));
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/User", () => ({ User: { findById: () => ({ select: () => ({ lean: doubles.user }) }) } }));
vi.mock("@/models/Patient", () => ({ Patient: { create: doubles.create, countDocuments: vi.fn(), find: vi.fn() } }));
vi.mock("@/lib/plan-limits", () => ({ withTenantQuotaTransaction: doubles.quotaTransaction }));

const tenantId = "000000000000000000000101";
function request() {
  const token = signSession({ userId: "000000000000000000000001", tenantId, role: "CLINIC_OWNER", permissions: [], tokenVersion: 0 });
  return new NextRequest("http://localhost/api/v1/patients", {
    method: "POST",
    headers: { cookie: `session_token=${token}` },
    body: JSON.stringify({ nationalId: "1234567890", firstName: "علی", lastName: "نمونه", phone: "09120000000" })
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  doubles.user.mockResolvedValue({ tenantId, role: "CLINIC_OWNER", status: "ACTIVE", sessionVersion: 0, permissions: [], patientId: null });
  doubles.quotaTransaction.mockImplementation(async (_tenantId, _quota, _increment, _current, operation) => operation({}));
});

describe("plan limit server enforcement", () => {
  it("rejects a direct patient API request when the quota service denies it", async () => {
    doubles.quotaTransaction.mockRejectedValue(new AppError("PLAN_PATIENTS_LIMIT_REACHED", 403));
    const response = await POST(request());
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe("PLAN_PATIENTS_LIMIT_REACHED");
    expect(doubles.create).not.toHaveBeenCalled();
  });

  it("checks quota before creating the patient record", async () => {
    doubles.create.mockResolvedValue([{ _id: "000000000000000000000301" }]);
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(doubles.quotaTransaction).toHaveBeenCalledWith(tenantId, "patients", 1, expect.any(Function), expect.any(Function));
    expect(doubles.create).toHaveBeenCalledOnce();
  });
});
