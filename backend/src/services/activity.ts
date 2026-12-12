import { Request } from 'express';
import { ActivityLog } from '../models/ActivityLog';
import { logger } from '../config/logger';

export async function logActivity(
  req: Request,
  action: string,
  summary: string,
  entityType?: string,
  entityId?: unknown,
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    await ActivityLog.create({
      actor: req.user?._id,
      action,
      summary,
      entityType,
      entityId: entityId ? String(entityId) : undefined,
      meta,
      ip: req.ip,
    });
  } catch (err) {
    // Audit failures must never break the request, but they must be visible.
    logger.error(`Failed to write activity log: ${err}`);
  }
}
