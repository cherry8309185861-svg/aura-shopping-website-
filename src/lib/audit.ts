import { prisma } from "./prisma";

export interface AuditInput {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | string | null;
  ipAddress?: string | null;
}

/**
 * Records a security or administrative audit trail entry.
 * Failures are logged rather than breaking user transactions.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId || null,
        actorEmail: input.actorEmail || null,
        actorRole: input.actorRole || null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId || null,
        details:
          typeof input.details === "string"
            ? input.details
            : input.details
            ? JSON.stringify(input.details)
            : null,
        ipAddress: input.ipAddress || null,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
