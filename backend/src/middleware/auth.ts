import { NextFunction, Request, Response } from 'express';
import { User, UserDoc, Role } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../services/tokens';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserDoc;
    }
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

async function loadUser(token: string): Promise<UserDoc> {
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }
  // Role and status are always read from the database, never from the token.
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  if (user.status === 'suspended') throw new ApiError(403, 'This account has been suspended', 'SUSPENDED');
  return user;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) throw ApiError.unauthorized();
    req.user = await loadUser(token);
    next();
  } catch (err) {
    next(err);
  }
}

/** Attaches req.user when a valid token is present; continues anonymously otherwise. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (token) {
      try {
        req.user = await loadUser(token);
      } catch {
        /* treat invalid token as guest on public routes */
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role as Role)) return next(ApiError.forbidden());
    next();
  };

export const requireStaff = requireRole('editor', 'super_admin');
export const requireSuperAdmin = requireRole('super_admin');
