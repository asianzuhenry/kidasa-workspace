import { Schema, model } from 'mongoose';

export const PRODUCT_TYPES = ['original', 'print', 'commission', 'digital'] as const;

const productImageSchema = new Schema(
  {
    publicId: { type: String, required: true },
    previewUrl: { type: String, required: true },
    thumbUrl: { type: String, required: true },
    width: Number,
    height: Number,
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 4000, default: '' },
    type: { type: String, enum: PRODUCT_TYPES, default: 'original', index: true },
    category: { type: Schema.Types.ObjectId, ref: 'ProductCategory', index: true },
    images: { type: [productImageSchema], default: [] },
    price: { type: Number, required: true, min: 0 }, // integer UGX
    currency: { type: String, default: 'UGX' },
    inventory: {
      tracked: { type: Boolean, default: true },
      quantity: { type: Number, default: 1, min: 0 },
    },
    availability: {
      type: String,
      enum: ['available', 'sold_out', 'made_to_order', 'hidden'],
      default: 'available',
    },
    linkedArtwork: { type: Schema.Types.ObjectId, ref: 'Artwork' },
    featured: { type: Boolean, default: false },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    // Reserved for the future digital-delivery module (private asset id, licence terms).
    digital: {
      privateAssetId: { type: String, select: false },
      licenceTerms: { type: String },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

productSchema.index({ status: 1, availability: 1, createdAt: -1 });
productSchema.index({ name: 'text', description: 'text' });

productSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.__v;
    return ret;
  },
});

export const Product = model('Product', productSchema);
