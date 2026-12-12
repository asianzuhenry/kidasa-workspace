import { Router } from 'express';
import { z } from 'zod';
import { ArtworkCategory, ProductCategory } from '../models/Category';
import { Artwork } from '../models/Artwork';
import { Product } from '../models/Product';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { uniqueSlug } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { logActivity } from '../services/activity';

export const publicRouter = Router();
export const adminRouter = Router();

const body = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: z.string().trim().max(400).optional(),
  order: z.number().int().min(0).max(9999).optional(),
});

publicRouter.get(
  '/product-categories',
  asyncHandler(async (_req, res) => {
    const cats = await ProductCategory.find().sort({ order: 1, name: 1 }).lean();
    const counts = await Product.aggregate([
      { $match: { status: 'published', availability: { $ne: 'hidden' } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json({ data: cats.map((c) => ({ ...c, count: map.get(String(c._id)) ?? 0 })) });
  }),
);

function crud(path: string, model: typeof ArtworkCategory | typeof ProductCategory, label: string, inUse: (id: string) => Promise<boolean>) {
  adminRouter.post(
    path,
    validate({ body }),
    asyncHandler(async (req, res) => {
      const doc = await model.create({ ...req.body, slug: await uniqueSlug(model as any, req.body.name) });
      await logActivity(req, `${label}.create`, `Created ${label.replace('-', ' ')} "${doc.name}"`, label, doc.id);
      res.status(201).json({ data: doc });
    }),
  );

  adminRouter.patch(
    `${path}/:id`,
    validate({ body: body.partial() }),
    asyncHandler(async (req, res) => {
      const doc = await model.findById(p(req.params.id));
      if (!doc) throw ApiError.notFound('Category not found');
      if (req.body.name && req.body.name !== doc.name) {
        doc.name = req.body.name;
        doc.slug = await uniqueSlug(model as any, req.body.name, doc.id);
      }
      if (req.body.description !== undefined) doc.description = req.body.description;
      if (req.body.order !== undefined) doc.order = req.body.order;
      await doc.save();
      await logActivity(req, `${label}.update`, `Updated ${label.replace('-', ' ')} "${doc.name}"`, label, doc.id);
      res.json({ data: doc });
    }),
  );

  adminRouter.delete(
    `${path}/:id`,
    asyncHandler(async (req, res) => {
      const doc = await model.findById(p(req.params.id));
      if (!doc) throw ApiError.notFound('Category not found');
      if (await inUse(doc.id)) {
        throw ApiError.conflict('This category is still in use. Move or remove its items first.');
      }
      await doc.deleteOne();
      await logActivity(req, `${label}.delete`, `Deleted ${label.replace('-', ' ')} "${doc.name}"`, label, doc.id);
      res.json({ data: { ok: true } });
    }),
  );
}

crud('/artwork-categories', ArtworkCategory, 'artwork-category', async (id) => Boolean(await Artwork.exists({ category: id })));
crud('/product-categories', ProductCategory, 'product-category', async (id) => Boolean(await Product.exists({ category: id })));
