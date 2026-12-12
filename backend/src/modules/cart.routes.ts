import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Cart } from '../models/Cart';
import { Product } from '../models/Product';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();
router.use(authenticate);

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id');

/** Max purchasable quantity for a product, or throws if it can't be bought. */
export function maxQuantity(product: { type: string; availability: string; status: string; inventory?: { tracked?: boolean | null; quantity?: number | null } | null }): number {
  if (product.status !== 'published' || product.availability === 'hidden') throw ApiError.badRequest('This product is not available');
  if (product.availability === 'sold_out') throw ApiError.badRequest('This product is sold out');
  let max = 99;
  if (product.type === 'original') max = 1; // one-of-a-kind pieces
  if (product.inventory?.tracked) max = Math.min(max, product.inventory.quantity ?? 0);
  if (max <= 0) throw ApiError.badRequest('This product is sold out');
  return max;
}

async function buildCart(userId: string) {
  const cart = await Cart.findOne({ user: userId }).populate({ path: 'items.product', populate: { path: 'category', select: 'name slug' } });
  if (!cart) return { items: [], subtotal: 0 };
  // Drop lines whose product was deleted, hidden or unpublished.
  const live = cart.items.filter((i) => {
    const p: any = i.product;
    return p && p.status === 'published' && p.availability !== 'hidden';
  });
  if (live.length !== cart.items.length) {
    cart.set('items', live.map((i) => ({ product: (i.product as any)._id, quantity: i.quantity })));
    await cart.save();
  }
  const items = live.map((i) => ({ product: i.product, quantity: i.quantity }));
  const subtotal = items.reduce((sum, i) => sum + (i.product as any).price * i.quantity, 0);
  return { items, subtotal };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ data: await buildCart(req.user!.id) });
  }),
);

router.put(
  '/items',
  validate({ body: z.object({ productId: objectId, quantity: z.number().int().min(0).max(99) }) }),
  asyncHandler(async (req, res) => {
    const { productId, quantity } = req.body as { productId: string; quantity: number };
    const userId = req.user!._id;
    if (quantity === 0) {
      await Cart.updateOne({ user: userId }, { $pull: { items: { product: productId } } });
      return res.json({ data: await buildCart(req.user!.id) });
    }
    const product = await Product.findById(productId);
    if (!product) throw ApiError.notFound('Product not found');
    const max = maxQuantity(product);
    if (quantity > max) throw ApiError.badRequest(max === 1 ? 'Only one of this item is available' : `Only ${max} available`);
    const cart = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId, items: [] });
    const line = cart.items.find((i) => String(i.product) === productId);
    if (line) line.quantity = quantity;
    else cart.items.push({ product: product._id, quantity } as any);
    await cart.save();
    res.json({ data: await buildCart(req.user!.id) });
  }),
);

router.delete(
  '/items/:productId',
  asyncHandler(async (req, res) => {
    await Cart.updateOne({ user: req.user!._id }, { $pull: { items: { product: p(req.params.productId) } } });
    res.json({ data: await buildCart(req.user!.id) });
  }),
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    await Cart.updateOne({ user: req.user!._id }, { $set: { items: [] } });
    res.json({ data: { items: [], subtotal: 0 } });
  }),
);

router.post(
  '/merge',
  validate({
    body: z.object({
      items: z.array(z.object({ productId: objectId, quantity: z.number().int().min(1).max(99) })).max(50),
    }),
  }),
  asyncHandler(async (req, res) => {
    const cart = (await Cart.findOne({ user: req.user!._id })) ?? new Cart({ user: req.user!._id, items: [] });
    for (const { productId, quantity } of req.body.items as { productId: string; quantity: number }[]) {
      const product = await Product.findById(productId);
      if (!product) continue;
      let max: number;
      try {
        max = maxQuantity(product);
      } catch {
        continue; // silently skip items that can no longer be bought
      }
      const line = cart.items.find((i) => String(i.product) === productId);
      if (line) line.quantity = Math.min(max, Math.max(line.quantity, quantity));
      else cart.items.push({ product: product._id, quantity: Math.min(max, quantity) } as any);
    }
    await cart.save();
    res.json({ data: await buildCart(req.user!.id) });
  }),
);

export default router;
