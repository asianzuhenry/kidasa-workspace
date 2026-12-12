import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { getSettings } from '../models/WebsiteSettings';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { authLimiter } from '../middleware/rateLimit';
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  hashToken,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../services/tokens';
import { logActivity } from '../services/activity';

const router = Router();

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password,
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required').max(128),
});

// Constant-time-ish defence against user enumeration through response timing.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

async function issueSession(res: import('express').Response, userId: string, role: string) {
  const refresh = signRefreshToken(userId);
  await User.updateOne({ _id: userId }, { refreshTokenHash: hashToken(refresh) });
  setRefreshCookie(res, refresh);
  return signAccessToken(userId, role);
}

router.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const settings = await getSettings();
    if (settings.security?.allowRegistration === false) {
      throw new ApiError(403, 'Registration is currently closed', 'REGISTRATION_CLOSED');
    }
    const { name, email, password: pwd } = req.body;
    if (await User.exists({ email })) throw ApiError.conflict('An account with that email already exists');
    // Role is ALWAYS "user" here; client-supplied role fields are ignored by the schema.
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(pwd, env.BCRYPT_COST),
      role: 'user',
    });
    const accessToken = await issueSession(res, user.id, user.role);
    res.status(201).json({ data: { user, accessToken } });
  }),
);

router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password: pwd } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = await bcrypt.compare(pwd, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw ApiError.unauthorized('Incorrect email or password');
    if (user.status === 'suspended') throw new ApiError(403, 'This account has been suspended', 'SUSPENDED');
    user.lastLoginAt = new Date();
    await user.save();
    const accessToken = await issueSession(res, user.id, user.role);
    if (user.role !== 'user') {
      req.user = user;
      await logActivity(req, 'auth.login', `${user.name} (${user.role}) signed in`, 'User', user.id);
    }
    res.json({ data: { user, accessToken } });
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw ApiError.unauthorized('No session');
    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      clearRefreshCookie(res);
      throw ApiError.unauthorized('Session expired');
    }
    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || user.status === 'suspended' || !user.refreshTokenHash || user.refreshTokenHash !== hashToken(token)) {
      // Unknown or reused (already rotated) refresh token: revoke the session entirely.
      if (user) await User.updateOne({ _id: user._id }, { $unset: { refreshTokenHash: 1 } });
      clearRefreshCookie(res);
      throw ApiError.unauthorized('Session expired');
    }
    const accessToken = await issueSession(res, user.id, user.role);
    res.json({ data: { user, accessToken } });
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (token) {
      try {
        const { sub } = verifyRefreshToken(token);
        await User.updateOne({ _id: sub }, { $unset: { refreshTokenHash: 1 } });
      } catch {
        /* ignore */
      }
    }
    clearRefreshCookie(res);
    res.json({ data: { ok: true } });
  }),
);

router.get('/me', authenticate, (req, res) => {
  res.json({ data: { user: req.user } });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  avatarUrl: z.string().trim().url().max(500).optional().or(z.literal('')),
});

router.patch(
  '/me',
  authenticate,
  validate({ body: profileSchema }),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    Object.assign(user, req.body);
    await user.save();
    res.json({ data: { user } });
  }),
);

router.post(
  '/change-password',
  authenticate,
  authLimiter,
  validate({ body: z.object({ currentPassword: z.string().min(1), newPassword: password }) }),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!._id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
      throw ApiError.badRequest('Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(req.body.newPassword, env.BCRYPT_COST);
    await user.save();
    // Re-issue a fresh session so other sessions using the old refresh token are revoked.
    const accessToken = await issueSession(res, user.id, user.role);
    res.json({ data: { ok: true, accessToken } });
  }),
);

export default router;
