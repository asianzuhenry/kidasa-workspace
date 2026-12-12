import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Product, PRODUCT_TYPES } from '../models/Product';
import { ProductCategory } from '../models/Category';
import { Artwork } from '../models/Artwork';
import { getSettings } from '../models/WebsiteSettings';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex, pageMeta, parseBool, parsePagination, uniqueSlug } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { uploadImages } from '../middleware/upload';
import { deleteImage, storeImage } from '../services/images';
import { logActivity } from '../services/activity';
import { inquiryUrl } from '../services/whatsapp';

export const publicRouter = Router();
export const adminRouter = Router();

const VISIBLE = { status: 'published', availability: { $ne: 'hidden' } } as const;
const isObjectId = (id: string) => mongoose.isValidObjectId(id);

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  type: z.enum(PRODUCT_TYPES).optional(),
  availability: z.enum(['available', 'sold_out', 'made_to_order']).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['recent', 'price_asc', 'price_desc', 'name']).default('recent'),
  featured: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

const SORTS = {
  recent: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name: { name: 1 },
} as const;

publicRouter.get(
  '/products',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { q, category, type, availability, minPrice, maxPrice, sort, featured } = req.query as unknown as z.infer<typeof listQuery>;
    const { page, limit, skip } = parsePagination(req.query);
    const filter: Record<string, any> = { ...VISIBLE };
    if (category) {
      const cat = await ProductCategory.findOne({ slug: category }).select('_id');
      filter.category = cat?._id ?? null;
    }
    if (type) filter.type = type;
    if (availability) filter.availability = availability;
    if (parseBool(featured)) filter.featured = true;
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {
        ...(minPrice !== undefined ? { $gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { $lte: maxPrice } : {}),
      };
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { description: rx }];
    }
    const [items, total] = await Promise.all([
      Product.find(filter).sort(SORTS[sort] as any).skip(skip).limit(limit).populate('category', 'name slug').lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);

publicRouter.get(
  '/products/featured',
  asyncHandler(async (req, res) => {
    const limit = Math.min(24, parseInt(String(req.query.limit ?? '6'), 10) || 6);
    const settings = await getSettings();
    let items = await Product.find({ ...VISIBLE, featured: true }).sort({ createdAt: -1 }).limit(limit).populate('category', 'name slug').lean();
    const order = (settings.featuredProductIds ?? []).map(String);
    if (order.length) {
      items = items.sort((a, b) => {
        const ia = order.indexOf(String(a._id));
        const ib = order.indexOf(String(b._id));
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    }
    res.json({ data: items });
  }),
);

publicRouter.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({ slug: p(req.params.slug), status: 'published' })
      .populate('category', 'name slug')
      .populate('linkedArtwork', 'title slug image')
      .lean();
    if (!product) throw ApiError.notFound('Product not found');
    const whatsappUrl = await inquiryUrl('product', product.name, `/shop/${product.slug}`);
    res.json({ data: { ...product, whatsappUrl } });
  }),
);

// ---- Staff ----
const adminListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'published']).optional(),
  availability: z.enum(['available', 'sold_out', 'made_to_order', 'hidden']).optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

adminRouter.get(
  '/products',
  validate({ query: adminListQuery }),
  asyncHandler(async (req, res) => {
    const { q, status, availability } = req.query as z.infer<typeof adminListQuery>;
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (availability) filter.availability = availability;
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');
    const [items, total] = await Promise.all([
      Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).populate('category', 'name slug').lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);

adminRouter.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(p(req.params.id)).populate('category', 'name slug').lean();
    if (!product) throw ApiError.notFound('Product not found');
    res.json({ data: product });
  }),
);

const productBody = z.object({
  name: z.string().trim().min(1, 'Name is required').max(140),
  description: z.string().trim().max(4000).optional().default(''),
  type: z.enum(PRODUCT_TYPES).optional(),
  category: z.string().trim().optional(),
  price: z.coerce.number().int('Price must be a whole number').min(0),
  inventoryTracked: z.any().optional(),
  inventoryQuantity: z.coerce.number().int().min(0).optional(),
  availability: z.enum(['available', 'sold_out', 'made_to_order', 'hidden']).optional(),
  status: z.enum(['draft', 'published']).optional(),
  featured: z.any().optional(),
  linkedArtwork: z.string().trim().optional(),
});

async function resolveRefs(b: any) {
  if (b.category) {
    if (!isObjectId(b.category) || !(await ProductCategory.exists({ _id: b.category }))) throw ApiError.badRequest('Category does not exist');
  }
  if (b.linkedArtwork) {
    if (!isObjectId(b.linkedArtwork) || !(await Artwork.exists({ _id: b.linkedArtwork }))) throw ApiError.badRequest('Linked artwork does not exist');
  }
}

async function storeProductImages(files: Express.Multer.File[]) {
  const settings = await getSettings();
  const out = [];
  for (const f of files) {
    const s = await storeImage(f.buffer, 'products', settings.brand?.watermarkText || 'KIDASA WORKSPACE');
    out.push({ publicId: s.publicId, previewUrl: s.previewUrl, thumbUrl: s.thumbUrl, width: s.width, height: s.height });
  }
  return out;
}

type Availability = 'available' | 'sold_out' | 'made_to_order' | 'hidden';

function derivedAvailability(requested: string | undefined, tracked: boolean, qty: number): Availability {
  if (requested === 'hidden' || requested === 'made_to_order') return requested;
  if (tracked && qty <= 0) return 'sold_out';
  return (requested as Availability | undefined) ?? 'available';
}

adminRouter.post(
  '/products',
  uploadImages.array('images', 10),
  validate({ body: productBody }),
  asyncHandler(async (req, res) => {
    const b = req.body;
    await resolveRefs(b);
    const tracked = parseBool(b.inventoryTracked) ?? true;
    const qty = b.inventoryQuantity ?? 1;
    const product = await Product.create({
      name: b.name,
      slug: await uniqueSlug(Product, b.name),
      description: b.description,
      type: b.type ?? 'original',
      category: b.category || undefined,
      images: await storeProductImages((req.files as Express.Multer.File[]) ?? []),
      price: b.price,
      inventory: { tracked, quantity: qty },
      availability: derivedAvailability(b.availability, tracked, qty),
      status: b.status ?? 'draft',
      featured: parseBool(b.featured) ?? false,
      linkedArtwork: b.linkedArtwork || undefined,
      createdBy: req.user!._id,
    });
    await logActivity(req, 'product.create', `Created product "${product.name}"`, 'Product', product.id);
    res.status(201).json({ data: product });
  }),
);

adminRouter.patch(
  '/products/:id',
  uploadImages.array('images', 10),
  validate({ body: productBody.partial() }),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(p(req.params.id));
    if (!product) throw ApiError.notFound('Product not found');
    const b = req.body;
    await resolveRefs(b);
    if (b.name !== undefined && b.name !== product.name) {
      product.name = b.name;
      product.slug = await uniqueSlug(Product, b.name, product.id);
    }
    if (b.description !== undefined) product.description = b.description;
    if (b.type) product.type = b.type;
    if (b.category !== undefined) product.category = (b.category || undefined) as any;
    if (b.price !== undefined) product.price = b.price;
    if (b.inventoryTracked !== undefined) product.inventory!.tracked = parseBool(b.inventoryTracked) ?? true;
    if (b.inventoryQuantity !== undefined) product.inventory!.quantity = b.inventoryQuantity;
    if (b.status) product.status = b.status;
    if (b.featured !== undefined) product.featured = parseBool(b.featured) ?? false;
    if (b.linkedArtwork !== undefined) product.linkedArtwork = (b.linkedArtwork || undefined) as any;
    product.availability = derivedAvailability(b.availability ?? product.availability, product.inventory!.tracked, product.inventory!.quantity) as any;
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length) {
      if (product.images.length + files.length > 10) throw ApiError.badRequest('A product can have at most 10 images');
      product.images.push(...((await storeProductImages(files)) as any));
    }
    await product.save();
    await logActivity(req, 'product.update', `Updated product "${product.name}"`, 'Product', product.id);
    res.json({ data: product });
  }),
);

adminRouter.patch(
  '/products/:id/inventory',
  validate({
    body: z.object({
      quantity: z.number().int().min(0).optional(),
      tracked: z.boolean().optional(),
      availability: z.enum(['available', 'sold_out', 'made_to_order', 'hidden']).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(p(req.params.id));
    if (!product) throw ApiError.notFound('Product not found');
    if (req.body.quantity !== undefined) product.inventory!.quantity = req.body.quantity;
    if (req.body.tracked !== undefined) product.inventory!.tracked = req.body.tracked;
    product.availability = derivedAvailability(req.body.availability ?? product.availability, product.inventory!.tracked, product.inventory!.quantity) as any;
    await product.save();
    await logActivity(req, 'product.inventory', `Updated inventory for "${product.name}" (qty ${product.inventory!.quantity}, ${product.availability})`, 'Product', product.id);
    res.json({ data: product });
  }),
);

adminRouter.delete(
  '/products/:id/images/:publicId',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(p(req.params.id));
    if (!product) throw ApiError.notFound('Product not found');
    const idx = product.images.findIndex((i) => i.publicId === p(req.params.publicId));
    if (idx === -1) throw ApiError.notFound('Image not found');
    product.images.splice(idx, 1);
    await product.save();
    await deleteImage(p(req.params.publicId), 'products');
    res.json({ data: product });
  }),
);

adminRouter.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await Product.findById(p(req.params.id));
    if (!product) throw ApiError.notFound('Product not found');
    await Promise.all(product.images.map((i) => deleteImage(i.publicId, 'products')));
    await Artwork.updateMany({ linkedProduct: product._id }, { $unset: { linkedProduct: 1 } });
    await product.deleteOne();
    await logActivity(req, 'product.delete', `Deleted product "${product.name}"`, 'Product', product.id);
    res.json({ data: { ok: true } });
  }),
);
