import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { logger } from "./logger";
import { getClientIp } from "./request";

/** Record an admin action. Never throws: auditing must not break the action. */
export async function audit(
  userId: string | null,
  action: string,
  entity: string,
  entityId?: string | null,
  details?: Record<string, unknown>,
) {
  try {
    let ip: string | undefined;
    try {
      ip = await getClientIp();
    } catch {
      ip = undefined;
    }
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId: entityId ?? null,
        details: details ? (JSON.parse(JSON.stringify(details)) as Prisma.InputJsonValue) : undefined,
        ip,
      },
    });
  } catch (err) {
    logger.error("Failed to write audit log", { err, action, entity });
  }
}
