import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Order, ORDER_STATUSES, PAYMENT_STATUSES } from '../models/Order';
import { Product } from '../models/Product';
import { Cart } from '../models/Cart';
import { nextSequence } from '../models/Counter';
import { ApiError } from '../utils/ApiError';
import { p } from '../utils/params';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex, pageMeta, parsePagination } from '../utils/helpers';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { logActivity } from '../services/activity';
import { getPaymentProvider } from '../services/payments';
import { maxQuantity } from './cart.routes';

export const customerRouter = Router();
export const adminRouter = Router();

const PHYSICAL = new Set(['original', 'print']);

const detailsSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z.string().trim().min(7, 'Enter a valid phone number').max(30),
  address: z.string().trim().max(300).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

type Reserved = { id: mongoose.Types.ObjectId; qty: number };

async function releaseStock(reserved: Reserved[]) {
  await Promise.all(
    reserved.map(async ({ id, qty }) => {
      await Product.updateOne({ _id: id, 'inventory.tracked': true }, { $inc: { 'inventory.quantity': qty } });
      // Back in stock: reopen items that were flipped to sold out only because stock hit zero.
      await Product.updateOne({ _id: id, availability: 'sold_out', 'inventory.quantity': { $gt: 0 } }, { $set: { availability: 'available' } });
    }),
  );
}

customerRouter.post(
  '/',
  authenticate,
  validate({ body: z.object({ customerDetails: detailsSchema }) }),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const cart = await Cart.findOne({ user: user._id });
    if (!cart || cart.items.length === 0) throw ApiError.badRequest('Your cart is empty');

    // Prices, names and totals are ALWAYS taken from the database, never from the client.
    const products = await Product.find({ _id: { $in: cart.items.map((i) => i.product) } });
    const byId = new Map(products.map((p) => [p.id, p]));
    const lines = cart.items.map((i) => {
      const product = byId.get(String(i.product));
      if (!product) throw ApiError.badRequest('An item in your cart is no longer available');
      const max = maxQuantity(product);
      if (i.quantity > max) throw ApiError.conflict(`Only ${max} of "${product.name}" available`);
      return { product, quantity: i.quantity };
    });

    const needsAddress = lines.some((l) => PHYSICAL.has(l.product.type));
    if (needsAddress && !req.body.customerDetails.address) {
      throw ApiError.badRequest('A delivery address is required for physical items');
    }

    // Atomically reserve stock. If any line fails, roll back the lines already reserved.
    const reserved: Reserved[] = [];
    try {
      for (const { product, quantity } of lines) {
        if (!product.inventory?.tracked) continue;
        const r = await Product.updateOne(
          { _id: product._id, 'inventory.tracked': true, 'inventory.quantity': { $gte: quantity } },
          { $inc: { 'inventory.quantity': -quantity } },
        );
        if (r.modifiedCount === 0) throw ApiError.conflict(`"${product.name}" just sold out or has limited stock`);
        reserved.push({ id: product._id, qty: quantity });
      }
      await Product.updateMany(
        { _id: { $in: reserved.map((r) => r.id) }, 'inventory.quantity': { $lte: 0 }, availability: 'available' },
        { $set: { availability: 'sold_out' } },
      );

      const items = lines.map(({ product, quantity }) => ({
        product: product._id,
        name: product.name,
        image: product.images?.[0]?.thumbUrl,
        type: product.type,
        unitPrice: product.price,
        quantity,
        lineTotal: product.price * quantity,
      }));
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const seq = await nextSequence(`order-${new Date().getFullYear()}`);
      const orderNumber = `KW-${new Date().getFullYear()}-${String(seq).padStart(6, '0')}`;

      const provider = getPaymentProvider('manual');
      const charge = await provider.createCharge({
        orderNumber,
        amount: subtotal,
        currency: 'UGX',
        customer: req.body.customerDetails,
      });

      const order = await Order.create({
        orderNumber,
        customer: user._id,
        customerDetails: req.body.customerDetails,
        items,
        subtotal,
        total: subtotal,
        currency: 'UGX',
        status: 'pending',
        // Orders are never created as paid; only staff can verify and mark payment.
        payment: { status: charge.status, method: provider.key },
        statusHistory: [{ status: 'pending', note: 'Order placed', by: user._id }],
      });
      await Cart.updateOne({ user: user._id }, { $set: { items: [] } });
      res.status(201).json({ data: order });
    } catch (err) {
      await releaseStock(reserved);
      throw err;
    }
  }),
);

customerRouter.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ customer: req.user!._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ data: orders });
  }),
);

customerRouter.get(
  '/mine/:orderNumber',
  authenticate,
  asyncHandler(async (req, res) => {
    const order = await Order.findOne({ orderNumber: p(req.params.orderNumber), customer: req.user!._id }).lean();
    if (!order) throw ApiError.notFound('Order not found');
    res.json({ data: order });
  }),
);

// ---- Staff ----
const listQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

adminRouter.get(
  '/orders',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { status, paymentStatus, q, from, to } = req.query as z.infer<typeof listQuery>;
    const { page, limit, skip } = parsePagination(req.query, 20, 100);
    const filter: Record<string, any> = {};
    if (status) filter.status = status;
    if (paymentStatus) filter['payment.status'] = paymentStatus;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ orderNumber: rx }, { 'customerDetails.name': rx }, { 'customerDetails.email': rx }];
    }
    if (from || to) {
      filter.createdAt = {
        ...(from && !Number.isNaN(Date.parse(from)) ? { $gte: new Date(from) } : {}),
        ...(to && !Number.isNaN(Date.parse(to)) ? { $lte: new Date(new Date(to).setHours(23, 59, 59, 999)) } : {}),
      };
    }
    const [items, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ data: items, meta: pageMeta(page, limit, total) });
  }),
);

adminRouter.get(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await Order.findById(p(req.params.id)).populate('customer', 'name email phone').populate('statusHistory.by', 'name').lean();
    if (!order) throw ApiError.notFound('Order not found');
    res.json({ data: order });
  }),
);

adminRouter.patch(
  '/orders/:id/status',
  validate({ body: z.object({ status: z.enum(ORDER_STATUSES), note: z.string().trim().max(300).optional() }) }),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(p(req.params.id));
    if (!order) throw ApiError.notFound('Order not found');
    const { status, note } = req.body as { status: (typeof ORDER_STATUSES)[number]; note?: string };
    if (status === order.status) throw ApiError.badRequest('Order already has that status');
    if (order.status === 'cancelled') throw ApiError.badRequest('A cancelled order cannot be reopened');
    if (status === 'cancelled' && order.status === 'completed') throw ApiError.badRequest('A completed order cannot be cancelled');

    if (status === 'cancelled') {
      // Return reserved stock to inventory.
      await releaseStock(order.items.map((i) => ({ id: i.product as mongoose.Types.ObjectId, qty: i.quantity })));
    }
    order.status = status;
    order.statusHistory.push({ status, note, by: req.user!._id, at: new Date() } as any);
    await order.save();
    await logActivity(req, 'order.status', `Order ${order.orderNumber} → ${status}`, 'Order', order.id, { note });
    res.json({ data: order });
  }),
);

adminRouter.patch(
  '/orders/:id/payment',
  validate({
    body: z.object({
      status: z.enum(PAYMENT_STATUSES),
      method: z.string().trim().max(40).optional(),
      reference: z.string().trim().max(120).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const order = await Order.findById(p(req.params.id));
    if (!order) throw ApiError.notFound('Order not found');
    const { status, method, reference } = req.body as { status: (typeof PAYMENT_STATUSES)[number]; method?: string; reference?: string };

    if (status === 'paid') {
      // Never mark paid without verified payment evidence.
      if (!reference || reference.length < 3) {
        throw ApiError.badRequest('A payment reference (e.g. MoMo transaction ID or receipt number) is required to mark an order as paid');
      }
      if (order.status === 'cancelled') throw ApiError.badRequest('A cancelled order cannot be marked as paid');
      order.payment!.confirmedBy = req.user!._id;
      order.payment!.confirmedAt = new Date();
    }
    if (status === 'refunded' && order.payment!.status !== 'paid') {
      throw ApiError.badRequest('Only paid orders can be refunded');
    }
    order.payment!.status = status;
    if (method) order.payment!.method = method;
    if (reference) order.payment!.reference = reference;
    await order.save();
    await logActivity(req, 'order.payment', `Order ${order.orderNumber} payment → ${status}`, 'Order', order.id, { method, reference });
    res.json({ data: order });
  }),
);
