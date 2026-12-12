import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex, pageMeta, parsePagination } from '../utils/helpers';
import { requireStaff, requireSuperAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { logActivity } from '../services/activity';

export const adminRouter = Router();

const listQuery = z.object({
  role: z.enum(['super_admin', 'editor', 'user']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

adminRouter.get(
  '/users',
  requireSuperAdmin,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { role, status, q } = req.query as z.infer<typeof listQuery>;
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter: Record<string, unknown> = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    // lean() bypasses toJSON, so strip sensitive fields explicitly.
    res.json({ data: items.map(({ passwordHash, refreshTokenHash, __v, ...rest }: any) => rest), meta: pageMeta(page, limit, total) });
  }),
);

// Staff can see customers, with only fields relevant to orders.
adminRouter.get(
  '/customers',
  requireStaff,
  validate({ query: z.object({ q: z.string().trim().max(100).optional(), page: z.string().optional(), limit: z.string().optional() }) }),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter: Record<string, unknown> = { role: 'user' };
    const q = req.query.q as string | undefined;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).select('name email phone status createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    const stats = await Order.aggregate([
      { $match: { customer: { $in: users.map((u) => u._id) } } },
      { $group: { _id: '$customer', orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $eq: ['$payment.status', 'paid'] }, '$total', 0] } } } },
    ]);
    const map = new Map(stats.map((s) => [String(s._id), s]));
    res.json({
      data: users.map((u) => ({ ...u, orderCount: map.get(String(u._id))?.orders ?? 0, totalSpent: map.get(String(u._id))?.spent ?? 0 })),
      meta: pageMeta(page, limit, total),
    });
  }),
);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

adminRouter.post(
  '/editors',
  requireSuperAdmin,
  validate({
    body: z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().toLowerCase().email(),
      password,
      phone: z.string().trim().max(30).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    if (await User.exists({ email: req.body.email })) throw ApiError.conflict('An account with that email already exists');
    const editor = await User.create({
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone,
      passwordHash: await bcrypt.hash(req.body.password, env.BCRYPT_COST),
      role: 'editor', // fixed server-side; never taken from the client
      createdBy: req.user!._id,
    });
    await logActivity(req, 'editor.create', `Created editor account for ${editor.email}`, 'User', editor.id);
    res.status(201).json({ data: editor });
  }),
);

async function loadManageable(id: string, actorId: string) {
  const target = await User.findById(id);
  if (!target) throw ApiError.notFound('User not found');
  if (target.role === 'super_admin' && target.id !== actorId) throw ApiError.forbidden('Super administrator accounts cannot be modified');
  return target;
}

adminRouter.patch(
  '/users/:id',
  requireSuperAdmin,
  validate({ body: z.object({ name: z.string().trim().min(2).max(80).optional(), phone: z.string().trim().max(30).optional() }) }),
  asyncHandler(async (req, res) => {
    const target = await loadManageable(p(req.params.id), req.user!.id);
    if (req.body.name !== undefined) target.name = req.body.name;
    if (req.body.phone !== undefined) target.phone = req.body.phone;
    await target.save();
    await logActivity(req, 'user.update', `Updated user ${target.email}`, 'User', target.id);
    res.json({ data: target });
  }),
);

adminRouter.post(
  '/users/:id/suspend',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const target = await loadManageable(p(req.params.id), req.user!.id);
    if (target.id === req.user!.id) throw ApiError.badRequest('You cannot suspend your own account');
    if (target.role === 'super_admin') throw ApiError.forbidden('Super administrator accounts cannot be suspended');
    target.status = 'suspended';
    target.refreshTokenHash = undefined as any; // revoke active sessions
    await target.save();
    await logActivity(req, 'user.suspend', `Suspended ${target.email}`, 'User', target.id);
    res.json({ data: target });
  }),
);

adminRouter.post(
  '/users/:id/reactivate',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const target = await loadManageable(p(req.params.id), req.user!.id);
    target.status = 'active';
    await target.save();
    await logActivity(req, 'user.reactivate', `Reactivated ${target.email}`, 'User', target.id);
    res.json({ data: target });
  }),
);

adminRouter.delete(
  '/editors/:id',
  requireSuperAdmin,
  asyncHandler(async (req, res) => {
    const target = await User.findById(p(req.params.id));
    if (!target) throw ApiError.notFound('User not found');
    if (target.role !== 'editor') throw ApiError.badRequest('Only editor accounts can be deleted here');
    await target.deleteOne();
    await logActivity(req, 'editor.delete', `Deleted editor ${target.email}`, 'User', target.id);
    res.json({ data: { ok: true } });
  }),
);
