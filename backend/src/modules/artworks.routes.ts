import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Artwork } from '../models/Artwork';
import { ArtworkCategory } from '../models/Category';
import { Upvote } from '../models/Upvote';
import { getSettings } from '../models/WebsiteSettings';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex, pageMeta, parseBool, parseList, parsePagination, uniqueSlug } from '../utils/helpers';
import { authenticate, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { voteLimiter } from '../middleware/rateLimit';
import { uploadImage, uploadImages } from '../middleware/upload';
import { deleteImage, storeImage } from '../services/images';
import { logActivity } from '../services/activity';
import { inquiryUrl } from '../services/whatsapp';

export const publicRouter = Router();
export const adminRouter = Router();

const PUBLIC_FILTER = { status: 'published', visibility: 'public' } as const;

const isObjectId = (id: string) => mongoose.isValidObjectId(id);

async function withUpvoteState<T extends { _id: any }>(items: T[], userId?: string) {
  if (!userId || items.length === 0) return items.map((a) => ({ ...a, hasUpvoted: false }));
  const votes = await Upvote.find({ user: userId, artwork: { $in: items.map((i) => i._id) } }).select('artwork').lean();
  const set = new Set(votes.map((v) => String(v.artwork)));
  return items.map((a) => ({ ...a, hasUpvoted: set.has(String(a._id)) }));
}

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  tag: z.string().trim().max(60).optional(),
  sort: z.enum(['recent', 'popular', 'oldest', 'title']).default('recent'),
  featured: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

const SORTS = {
  recent: { publishedAt: -1, _id: -1 },
  popular: { upvoteCount: -1, publishedAt: -1 },
  oldest: { publishedAt: 1, _id: 1 },
  title: { title: 1 },
} as const;

publicRouter.get(
  '/artworks',
  optionalAuth,
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { q, category, tag, sort, featured } = req.query as z.infer<typeof listQuery>;
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, unknown> = { ...PUBLIC_FILTER };
    if (category) {
      const cat = await ArtworkCategory.findOne({ slug: category }).select('_id');
      filter.category = cat?._id ?? null;
    }
    if (tag) filter.tags = tag;
    if (parseBool(featured)) filter.featured = true;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { tags: rx }];
    }
    const [items, total] = await Promise.all([
      Artwork.find(filter).sort(SORTS[sort] as any).skip(skip).limit(limit).populate('category', 'name slug').lean(),
      Artwork.countDocuments(filter),
    ]);
    const data = await withUpvoteState(items, req.user?.id);
    res.json({ data, meta: pageMeta(page, limit, total) });
  }),
);

publicRouter.get(
  '/artworks/featured',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(24, parseInt(String(req.query.limit ?? '8'), 10) || 8);
    const settings = await getSettings();
    let items = await Artwork.find({ ...PUBLIC_FILTER, featured: true }).sort({ publishedAt: -1 }).limit(limit).populate('category', 'name slug').lean();
    // Respect explicit ordering from website settings when present.
    const order = (settings.featuredArtworkIds ?? []).map(String);
    if (order.length) {
      items = items.sort((a, b) => {
        const ia = order.indexOf(String(a._id));
        const ib = order.indexOf(String(b._id));
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    }
    res.json({ data: await withUpvoteState(items, req.user?.id) });
  }),
);

publicRouter.get(
  '/artworks/popular',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(24, parseInt(String(req.query.limit ?? '8'), 10) || 8);
    const items = await Artwork.find(PUBLIC_FILTER).sort({ upvoteCount: -1, publishedAt: -1 }).limit(limit).populate('category', 'name slug').lean();
    res.json({ data: await withUpvoteState(items, req.user?.id) });
  }),
);

publicRouter.get(
  '/artworks/:slug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findOne({ slug: p(req.params.slug), status: 'published' }).populate('category', 'name slug').populate('linkedProduct', 'name slug price availability images').lean();
    if (!artwork) throw ApiError.notFound('Artwork not found');
    const [detail] = await withUpvoteState([artwork], req.user?.id);
    const related = await Artwork.find({
      ...PUBLIC_FILTER,
      _id: { $ne: artwork._id },
      $or: [{ category: (artwork.category as any)?._id }, { tags: { $in: artwork.tags ?? [] } }],
    })
      .sort({ upvoteCount: -1 })
      .limit(6)
      .populate('category', 'name slug')
      .lean();
    const whatsappUrl = await inquiryUrl('artwork', artwork.title, `/gallery/${artwork.slug}`);
    res.json({ data: { ...detail, related: await withUpvoteState(related, req.user?.id), whatsappUrl, artist: 'KIDASA WORKSPACE' } });
  }),
);

publicRouter.get(
  '/artwork-categories',
  asyncHandler(async (_req, res) => {
    const cats = await ArtworkCategory.find().sort({ order: 1, name: 1 }).lean();
    const counts = await Artwork.aggregate([{ $match: PUBLIC_FILTER }, { $group: { _id: '$category', count: { $sum: 1 } } }]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json({ data: cats.map((c) => ({ ...c, count: map.get(String(c._id)) ?? 0 })) });
  }),
);

publicRouter.get(
  '/artwork-tags',
  asyncHandler(async (_req, res) => {
    const tags = await Artwork.aggregate([
      { $match: PUBLIC_FILTER },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 100 },
    ]);
    res.json({ data: tags.map((t) => ({ tag: t._id, count: t.count })) });
  }),
);

// ---- Upvotes ----

async function upvoteResult(artworkId: string, userId: string) {
  const artwork = await Artwork.findById(artworkId).select('upvoteCount');
  const hasUpvoted = Boolean(await Upvote.exists({ user: userId, artwork: artworkId }));
  return { upvoteCount: artwork?.upvoteCount ?? 0, hasUpvoted };
}

publicRouter.post(
  '/artworks/:id/upvote',
  authenticate,
  voteLimiter,
  asyncHandler(async (req, res) => {
    const id = p(req.params.id);
    if (!isObjectId(id)) throw ApiError.badRequest('Invalid artwork id');
    const artwork = await Artwork.findOne({ _id: id, status: 'published' }).select('_id');
    if (!artwork) throw ApiError.notFound('Artwork not found');
    try {
      // The unique {user, artwork} index guarantees one vote per user even under races.
      await Upvote.create({ user: req.user!._id, artwork: id });
    } catch (err: any) {
      if (err?.code === 11000) {
        throw new ApiError(409, 'You have already upvoted this artwork', 'ALREADY_UPVOTED', await upvoteResult(id, req.user!.id));
      }
      throw err;
    }
    await Artwork.updateOne({ _id: id }, { $inc: { upvoteCount: 1 } });
    res.status(201).json({ data: await upvoteResult(id, req.user!.id) });
  }),
);

publicRouter.delete(
  '/artworks/:id/upvote',
  authenticate,
  voteLimiter,
  asyncHandler(async (req, res) => {
    const id = p(req.params.id);
    if (!isObjectId(id)) throw ApiError.badRequest('Invalid artwork id');
    const removed = await Upvote.findOneAndDelete({ user: req.user!._id, artwork: id });
    // Only decrement when a vote was actually removed, so counts can never drift negative.
    if (removed) await Artwork.updateOne({ _id: id, upvoteCount: { $gt: 0 } }, { $inc: { upvoteCount: -1 } });
    res.json({ data: await upvoteResult(id, req.user!.id) });
  }),
);

publicRouter.get(
  '/me/upvotes',
  authenticate,
  asyncHandler(async (req, res) => {
    const votes = await Upvote.find({ user: req.user!._id }).sort({ createdAt: -1 }).limit(100).populate({
      path: 'artwork',
      match: PUBLIC_FILTER,
      populate: { path: 'category', select: 'name slug' },
    }).lean();
    const data = votes.map((v) => v.artwork).filter(Boolean).map((a) => ({ ...(a as object), hasUpvoted: true }));
    res.json({ data });
  }),
);

// ---- Staff: artwork management (authenticate + requireStaff applied where /admin is mounted) ----

const adminListQuery = z.object({
  status: z.enum(['draft', 'published', 'archived']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

adminRouter.get(
  '/artworks',
  validate({ query: adminListQuery }),
  asyncHandler(async (req, res) => {
    const { status, q } = req.query as z.infer<typeof adminListQuery>;
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (q) filter.title = new RegExp(escapeRegex(q), 'i');
    const [items, total] = await Promise.all([
      Artwork.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).populate('category', 'name slug').lean(),
      Artwork.countDocuments(filter),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);

adminRouter.get(
  '/artworks/:id',
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findById(p(req.params.id)).populate('category', 'name slug').lean();
    if (!artwork) throw ApiError.notFound('Artwork not found');
    res.json({ data: artwork });
  }),
);

const artworkBody = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  description: z.string().trim().max(4000).optional().default(''),
  category: z.string().trim().optional(),
  tags: z.any().optional(),
  createdOn: z.string().trim().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  featured: z.any().optional(),
  visibility: z.enum(['public', 'unlisted']).optional(),
  linkedProduct: z.string().trim().optional(),
});

async function resolveCategory(id?: string) {
  if (!id) return undefined;
  if (!isObjectId(id)) throw ApiError.badRequest('Invalid category');
  if (!(await ArtworkCategory.exists({ _id: id }))) throw ApiError.badRequest('Category does not exist');
  return id;
}

adminRouter.post(
  '/artworks',
  uploadImage.single('image'),
  validate({ body: artworkBody }),
  asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.badRequest('A main image is required');
    const settings = await getSettings();
    const b = req.body;
    const stored = await storeImage(req.file.buffer, 'artworks', settings.brand?.watermarkText || 'KIDASA WORKSPACE');
    const status = b.status ?? 'draft';
    const artwork = await Artwork.create({
      title: b.title,
      slug: await uniqueSlug(Artwork, b.title),
      description: b.description,
      category: await resolveCategory(b.category),
      tags: parseList(b.tags),
      image: { publicId: stored.publicId, previewUrl: stored.previewUrl, thumbUrl: stored.thumbUrl, width: stored.width, height: stored.height },
      originalPublicId: stored.originalPublicId,
      createdOn: b.createdOn ? new Date(b.createdOn) : undefined,
      status,
      publishedAt: status === 'published' ? new Date() : undefined,
      featured: parseBool(b.featured) ?? false,
      visibility: b.visibility ?? 'public',
      linkedProduct: b.linkedProduct && isObjectId(b.linkedProduct) ? b.linkedProduct : undefined,
      createdBy: req.user!._id,
    });
    await logActivity(req, 'artwork.create', `Created artwork "${artwork.title}" (${status})`, 'Artwork', artwork.id);
    res.status(201).json({ data: artwork });
  }),
);

adminRouter.patch(
  '/artworks/:id',
  uploadImage.single('image'),
  validate({ body: artworkBody.partial() }),
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findById(p(req.params.id)).select('+originalPublicId');
    if (!artwork) throw ApiError.notFound('Artwork not found');
    const b = req.body;
    if (b.title !== undefined && b.title !== artwork.title) {
      artwork.title = b.title;
      artwork.slug = await uniqueSlug(Artwork, b.title, artwork.id);
    }
    if (b.description !== undefined) artwork.description = b.description;
    if (b.category !== undefined) artwork.category = (await resolveCategory(b.category || undefined)) as any;
    if (b.tags !== undefined) artwork.tags = parseList(b.tags);
    if (b.createdOn !== undefined) artwork.createdOn = b.createdOn ? new Date(b.createdOn) : (undefined as any);
    if (b.visibility) artwork.visibility = b.visibility;
    if (b.featured !== undefined) artwork.featured = parseBool(b.featured) ?? false;
    if (b.linkedProduct !== undefined) artwork.linkedProduct = (b.linkedProduct && isObjectId(b.linkedProduct) ? b.linkedProduct : undefined) as any;
    if (b.status && b.status !== artwork.status) {
      artwork.status = b.status;
      if (b.status === 'published' && !artwork.publishedAt) artwork.publishedAt = new Date();
    }
    if (req.file) {
      const settings = await getSettings();
      const stored = await storeImage(req.file.buffer, 'artworks', settings.brand?.watermarkText || 'KIDASA WORKSPACE');
      const old = { publicId: artwork.image.publicId, originalPublicId: artwork.originalPublicId };
      artwork.image = { publicId: stored.publicId, previewUrl: stored.previewUrl, thumbUrl: stored.thumbUrl, width: stored.width, height: stored.height } as any;
      artwork.originalPublicId = stored.originalPublicId;
      await deleteImage(old.publicId, 'artworks', old.originalPublicId ?? undefined);
    }
    await artwork.save();
    await logActivity(req, 'artwork.update', `Updated artwork "${artwork.title}"`, 'Artwork', artwork.id);
    res.json({ data: artwork });
  }),
);

adminRouter.post(
  '/artworks/:id/images',
  uploadImages.array('images', 10),
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findById(p(req.params.id));
    if (!artwork) throw ApiError.notFound('Artwork not found');
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (!files.length) throw ApiError.badRequest('No images uploaded');
    if (artwork.additionalImages.length + files.length > 10) throw ApiError.badRequest('An artwork can have at most 10 additional images');
    const settings = await getSettings();
    for (const file of files) {
      const s = await storeImage(file.buffer, 'artworks', settings.brand?.watermarkText || 'KIDASA WORKSPACE');
      artwork.additionalImages.push({ publicId: s.publicId, previewUrl: s.previewUrl, thumbUrl: s.thumbUrl, width: s.width, height: s.height } as any);
    }
    await artwork.save();
    await logActivity(req, 'artwork.images.add', `Added ${files.length} image(s) to "${artwork.title}"`, 'Artwork', artwork.id);
    res.status(201).json({ data: artwork });
  }),
);

adminRouter.delete(
  '/artworks/:id/images/:publicId',
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findById(p(req.params.id));
    if (!artwork) throw ApiError.notFound('Artwork not found');
    const idx = artwork.additionalImages.findIndex((i) => i.publicId === p(req.params.publicId));
    if (idx === -1) throw ApiError.notFound('Image not found');
    artwork.additionalImages.splice(idx, 1);
    await artwork.save();
    await deleteImage(p(req.params.publicId), 'artworks');
    await logActivity(req, 'artwork.images.remove', `Removed an image from "${artwork.title}"`, 'Artwork', artwork.id);
    res.json({ data: artwork });
  }),
);

async function setStatus(req: any, res: any, status: 'draft' | 'published' | 'archived', verb: string) {
  const artwork = await Artwork.findById(p(req.params.id));
  if (!artwork) throw ApiError.notFound('Artwork not found');
  artwork.status = status;
  if (status === 'published' && !artwork.publishedAt) artwork.publishedAt = new Date();
  await artwork.save();
  await logActivity(req, `artwork.${verb}`, `${verb[0].toUpperCase()}${verb.slice(1)} artwork "${artwork.title}"`, 'Artwork', artwork.id);
  res.json({ data: artwork });
}

adminRouter.post('/artworks/:id/publish', asyncHandler((req, res) => setStatus(req, res, 'published', 'published')));
adminRouter.post('/artworks/:id/unpublish', asyncHandler((req, res) => setStatus(req, res, 'draft', 'unpublished')));
adminRouter.post('/artworks/:id/archive', asyncHandler((req, res) => setStatus(req, res, 'archived', 'archived')));

adminRouter.post(
  '/artworks/:id/feature',
  validate({ body: z.object({ featured: z.boolean() }) }),
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findByIdAndUpdate(p(req.params.id), { featured: req.body.featured }, { new: true });
    if (!artwork) throw ApiError.notFound('Artwork not found');
    await logActivity(req, 'artwork.feature', `${req.body.featured ? 'Featured' : 'Unfeatured'} "${artwork.title}"`, 'Artwork', artwork.id);
    res.json({ data: artwork });
  }),
);

adminRouter.delete(
  '/artworks/:id',
  asyncHandler(async (req, res) => {
    const artwork = await Artwork.findById(p(req.params.id)).select('+originalPublicId');
    if (!artwork) throw ApiError.notFound('Artwork not found');
    await Promise.all([
      deleteImage(artwork.image.publicId, 'artworks', artwork.originalPublicId ?? undefined),
      ...artwork.additionalImages.map((i) => deleteImage(i.publicId, 'artworks')),
      Upvote.deleteMany({ artwork: artwork._id }),
    ]);
    await artwork.deleteOne();
    await logActivity(req, 'artwork.delete', `Deleted artwork "${artwork.title}"`, 'Artwork', artwork.id);
    res.json({ data: { ok: true } });
  }),
);
