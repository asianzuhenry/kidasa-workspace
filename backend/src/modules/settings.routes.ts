import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { getSettings } from '../models/WebsiteSettings';
import { ContactMessage } from '../models/ContactMessage';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiError } from '../utils/ApiError';
import { pageMeta, parsePagination } from '../utils/helpers';
import { requireSuperAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { contactLimiter } from '../middleware/rateLimit';
import { uploadImage } from '../middleware/upload';
import { storeImage } from '../services/images';
import { logActivity } from '../services/activity';
import { env } from '../config/env';

export const publicRouter = Router();
export const adminRouter = Router();

function publicShape(s: any) {
  const o = s.toObject ? s.toObject() : s;
  return {
    brand: { name: o.brand?.name, tagline: o.brand?.tagline, logoUrl: o.brand?.logoUrl },
    home: o.home,
    about: o.about,
    contact: { ...o.contact, whatsappNumber: o.contact?.whatsappNumber || env.WHATSAPP_NUMBER },
    social: o.social,
    featuredArtworkIds: o.featuredArtworkIds ?? [],
    featuredProductIds: o.featuredProductIds ?? [],
  };
}

publicRouter.get(
  '/settings/public',
  asyncHandler(async (_req, res) => {
    res.json({ data: publicShape(await getSettings()) });
  }),
);

const url = z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//i.test(v), 'Must be a full URL starting with http(s)://');
const ids = z.array(z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id')).max(24);

const contentSchema = z.object({
  home: z
    .object({
      heroHeadline: z.string().trim().max(140),
      heroIntro: z.string().trim().max(600),
      heroImage: url,
      ctaText: z.string().trim().max(300),
    })
    .partial()
    .optional(),
  about: z
    .object({
      bio: z.string().trim().max(6000),
      journey: z.string().trim().max(6000),
      philosophy: z.string().trim().max(6000),
      disciplines: z.array(z.string().trim().min(1).max(80)).max(30),
      achievements: z.array(z.string().trim().min(1).max(200)).max(50),
      portraitUrl: url,
    })
    .partial()
    .optional(),
  contact: z
    .object({
      email: z.union([z.literal(''), z.string().trim().email()]),
      phone: z.string().trim().max(30),
      whatsappNumber: z.string().trim().max(20).regex(/^[0-9+\s-]*$/, 'Use digits only (with country code)'),
      address: z.string().trim().max(200),
    })
    .partial()
    .optional(),
  social: z
    .object({ instagram: url, facebook: url, x: url, tiktok: url, youtube: url })
    .partial()
    .optional(),
  featuredArtworkIds: ids.optional(),
  featuredProductIds: ids.optional(),
});

adminRouter.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const s = (await getSettings()).toObject();
    // Sensitive configuration is only revealed to the super administrator.
    if (req.user!.role !== 'super_admin') {
      delete (s as any).security;
      s.brand = { name: s.brand?.name, tagline: s.brand?.tagline, logoUrl: s.brand?.logoUrl } as any;
    }
    res.json({ data: s });
  }),
);

adminRouter.patch(
  '/settings/content',
  validate({ body: contentSchema }),
  asyncHandler(async (req, res) => {
    const s = await getSettings();
    const b = req.body as z.infer<typeof contentSchema>;
    for (const section of ['home', 'about', 'contact', 'social'] as const) {
      if (b[section]) (s as any)[section] = { ...(s as any)[section]?.toObject?.(), ...b[section] };
    }
    if (b.featuredArtworkIds) s.set('featuredArtworkIds', b.featuredArtworkIds);
    if (b.featuredProductIds) s.set('featuredProductIds', b.featuredProductIds);
    await s.save();
    await logActivity(req, 'settings.content', 'Updated website content', 'WebsiteSettings', s.id, { sections: Object.keys(b) });
    res.json({ data: s });
  }),
);

adminRouter.patch(
  '/settings/system',
  requireSuperAdmin,
  validate({
    body: z.object({
      watermarkText: z.string().trim().min(1).max(40).optional(),
      allowRegistration: z.boolean().optional(),
      paymentMethods: z.array(z.enum(['manual', 'mtn_momo', 'airtel_money', 'card'])).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const s = await getSettings();
    if (req.body.watermarkText) s.brand!.watermarkText = req.body.watermarkText;
    if (req.body.allowRegistration !== undefined) s.security!.allowRegistration = req.body.allowRegistration;
    if (req.body.paymentMethods) s.security!.paymentMethods = req.body.paymentMethods;
    await s.save();
    await logActivity(req, 'settings.system', 'Updated system settings', 'WebsiteSettings', s.id, req.body);
    res.json({ data: s });
  }),
);

adminRouter.post(
  '/settings/upload',
  uploadImage.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.badRequest('An image is required');
    // Site imagery (hero, portrait) is not watermarked.
    const stored = await storeImage(req.file.buffer, 'site', '', { watermark: false });
    await logActivity(req, 'settings.upload', 'Uploaded a site image', 'WebsiteSettings');
    res.status(201).json({ data: { url: stored.previewUrl, thumbUrl: stored.thumbUrl } });
  }),
);

// ---- Contact form ----
publicRouter.post(
  '/contact',
  contactLimiter,
  validate({
    body: z.object({
      name: z.string().trim().min(2, 'Name is required').max(100),
      email: z.string().trim().toLowerCase().email('Enter a valid email'),
      subject: z.string().trim().max(160).optional(),
      message: z.string().trim().min(10, 'Message is too short').max(4000),
    }),
  }),
  asyncHandler(async (req, res) => {
    await ContactMessage.create(req.body);
    res.status(201).json({ data: { ok: true } });
  }),
);

adminRouter.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const [items, total] = await Promise.all([
      ContactMessage.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      ContactMessage.countDocuments(),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);
