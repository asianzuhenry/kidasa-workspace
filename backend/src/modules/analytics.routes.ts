import { Router } from 'express';
import { Artwork } from '../models/Artwork';
import { Product } from '../models/Product';
import { User } from '../models/User';
import { Order } from '../models/Order';
import { Upvote } from '../models/Upvote';
import { ActivityLog } from '../models/ActivityLog';
import { asyncHandler } from '../utils/asyncHandler';
import { pageMeta, parsePagination } from '../utils/helpers';

export const adminRouter = Router();

adminRouter.get(
  '/analytics/overview',
  asyncHandler(async (_req, res) => {
    const [totalArtworks, publishedArtworks, draftArtworks, totalUpvotes, users, totalProducts, pendingOrders, completedOrders, revenue, totalOrders] =
      await Promise.all([
        Artwork.countDocuments(),
        Artwork.countDocuments({ status: 'published' }),
        Artwork.countDocuments({ status: 'draft' }),
        Upvote.countDocuments(),
        User.countDocuments({ role: 'user' }),
        Product.countDocuments(),
        Order.countDocuments({ status: 'pending' }),
        Order.countDocuments({ status: 'completed' }),
        Order.aggregate([{ $match: { 'payment.status': 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
        Order.countDocuments(),
      ]);
    res.json({
      data: {
        totalArtworks,
        publishedArtworks,
        draftArtworks,
        totalUpvotes,
        registeredUsers: users,
        totalProducts,
        pendingOrders,
        completedOrders,
        totalOrders,
        revenue: revenue[0]?.total ?? 0,
        currency: 'UGX',
      },
    });
  }),
);

adminRouter.get(
  '/analytics/popular-artworks',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, parseInt(String(req.query.limit ?? '8'), 10) || 8);
    const items = await Artwork.find({ status: 'published' }).sort({ upvoteCount: -1 }).limit(limit).select('title slug image upvoteCount').lean();
    res.json({ data: items });
  }),
);

adminRouter.get(
  '/analytics/sales',
  asyncHandler(async (_req, res) => {
    const since = new Date();
    since.setDate(since.getDate() - 29);
    since.setHours(0, 0, 0, 0);
    const rows = await Order.aggregate([
      { $match: { 'payment.status': 'paid', createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]);
    const map = new Map(rows.map((r) => [r._id, r]));
    const data = [];
    for (let i = 0; i < 30; i += 1) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      data.push({ date: key, revenue: map.get(key)?.revenue ?? 0, orders: map.get(key)?.orders ?? 0 });
    }
    res.json({ data });
  }),
);

adminRouter.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    // Super administrators see everything; editors only see their own actions.
    const filter = req.user!.role === 'super_admin' ? {} : { actor: req.user!._id };
    const [items, total] = await Promise.all([
      ActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('actor', 'name email role').lean(),
      ActivityLog.countDocuments(filter),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);
