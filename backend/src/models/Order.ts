import { Schema, model } from 'mongoose';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerDetails: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      notes: { type: String, trim: true, maxlength: 1000, default: '' },
    },
    items: [
      {
        _id: false,
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        image: { type: String },
        type: { type: String },
        unitPrice: { type: Number, required: true, min: 0 },
        quantity: { type: Number, required: true, min: 1 },
        lineTotal: { type: Number, required: true, min: 0 },
      },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'UGX' },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    payment: {
      status: { type: String, enum: PAYMENT_STATUSES, default: 'unpaid', index: true },
      method: { type: String, default: 'manual' },
      reference: { type: String, trim: true },
      confirmedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      confirmedAt: { type: Date },
    },
    statusHistory: [
      {
        _id: false,
        status: String,
        note: String,
        by: { type: Schema.Types.ObjectId, ref: 'User' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'customerDetails.email': 1 });
orderSchema.index({ 'customerDetails.name': 'text', orderNumber: 'text', 'customerDetails.email': 'text' });

orderSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.__v;
    return ret;
  },
});

export const Order = model('Order', orderSchema);
