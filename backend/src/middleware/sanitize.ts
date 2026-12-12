import { NextFunction, Request, Response } from 'express';

/**
 * Protects against NoSQL operator injection by removing any key that starts with "$"
 * or contains "." from body, query and params. Works in place (Express 5 safe).
 */
function clean(value: unknown): void {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach(clean);
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      clean(obj[key]);
    }
  }
}

export function sanitize(req: Request, _res: Response, next: NextFunction) {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
}
