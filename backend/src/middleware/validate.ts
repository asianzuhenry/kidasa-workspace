import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError';

interface Schemas {
  body?: ZodType<any>;
  query?: ZodType<any>;
  params?: ZodType<any>;
}

/** Validates and replaces body/query/params with the parsed (typed, stripped) values. */
export const validate =
  (schemas: Schemas) => (req: Request, _res: Response, next: NextFunction) => {
    try {
      for (const key of ['body', 'query', 'params'] as const) {
        const schema = schemas[key];
        if (!schema) continue;
        const result = schema.safeParse(req[key]);
        if (!result.success) {
          const details = result.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          }));
          throw new ApiError(400, details[0]?.message ?? 'Validation failed', 'VALIDATION_ERROR', details);
        }
        if (key === 'query') {
          // req.query is read-only on Express 5; mutate in place instead.
          const q = req.query as Record<string, unknown>;
          Object.keys(q).forEach((k) => delete q[k]);
          Object.assign(q, result.data);
        } else {
          (req as any)[key] = result.data;
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };
