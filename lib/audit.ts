import type { ClientSession } from "mongoose";
import { AuditLog } from "@/models/AuditLog";

export type AuditActorType = "USER" | "ANONYMOUS" | "SYSTEM";

type AuditParams = {
  tenantId: string;
  actorUserId?: string;
  actorType?: AuditActorType;
  action: string;
  target?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
};

export async function logAuditEvent(params: AuditParams, session?: ClientSession) {
  await AuditLog.create([{
    tenantId: params.tenantId,
    ...(params.actorUserId ? { actorUserId: params.actorUserId } : {}),
    actorType: params.actorType || (params.actorUserId ? "USER" : "ANONYMOUS"),
    action: params.action,
    target: params.target,
    targetId: params.targetId,
    ip: params.ip,
    userAgent: params.userAgent,
    metadata: params.metadata || {}
  }], { session });
}
