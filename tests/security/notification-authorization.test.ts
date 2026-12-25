import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const state = vi.hoisted(() => ({
  find: vi.fn(),
  countDocuments: vi.fn(),
  findOneAndUpdate: vi.fn()
}));

vi.mock("@/lib/api", () => ({
  withAuth: (_request: unknown, handler: (ctx: unknown) => unknown) => handler({
    tenantId: "tenant-A",
    userId: "user-A",
    role: "DOCTOR",
    permissions: [],
    patientId: null
  }),
  requireTenantContext: (ctx: { tenantId: string }) => ctx.tenantId,
  withTenantFilter: (ctx: { tenantId: string }, query: Record<string, unknown> = {}) => ({ ...query, tenantId: ctx.tenantId })
}));

vi.mock("@/models/Notification", () => ({
  Notification: {
    find: state.find,
    countDocuments: state.countDocuments,
    findOneAndUpdate: state.findOneAndUpdate
  }
}));

import { GET } from "@/app/api/v1/notifications/route";
import { PATCH } from "@/app/api/v1/notifications/[id]/route";

describe("notification tenant and user authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.find.mockReturnValue({
      select: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) })
    });
    state.countDocuments.mockResolvedValue(0);
    state.findOneAndUpdate.mockReturnValue({ select: async () => ({ _id: "notice-A", readAt: new Date() }) });
  });

  it("scopes inbox rows and unread count to the authenticated user and tenant", async () => {
    await GET(new NextRequest("http://localhost/api/v1/notifications"));
    expect(state.find).toHaveBeenCalledWith({ userId: "user-A", channel: "IN_APP", tenantId: "tenant-A" });
    expect(state.countDocuments).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-A",
      channel: "IN_APP",
      tenantId: "tenant-A",
      readAt: expect.objectContaining({ $exists: false })
    }));
  });

  it("scopes read updates to the authenticated user, tenant and in-app channel", async () => {
    await PATCH(new NextRequest("http://localhost/api/v1/notifications/000000000000000000000001", { method: "PATCH" }), { params: Promise.resolve({ id: "000000000000000000000001" }) });
    expect(state.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: expect.anything(), userId: "user-A", channel: "IN_APP", tenantId: "tenant-A" },
      { $set: { readAt: expect.any(Date) } },
      { new: true }
    );
  });
});
