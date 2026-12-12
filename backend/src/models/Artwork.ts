import { Schema, model } from 'mongoose';

const imageSchema = new Schema(
  {
    publicId: { type: String, required: true },
    previewUrl: { type: String, required: true },
    thumbUrl: { type: String, required: true },
    width: Number,
    height: Number,
  },
  { _id: false },
);

const artworkSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, trim: true, maxlength: 4000, default: '' },
    category: { type: Schema.Types.ObjectId, ref: 'ArtworkCategory', index: true },
    tags: { type: [String], default: [], index: true },
    image: { type: imageSchema, required: true },
    // Private original — never serialised, reserved for future verified-purchaser delivery.
    originalPublicId: { type: String, select: false },
    additionalImages: { type: [imageSchema], default: [] },
    createdOn: { type: Date },
    publishedAt: { type: Date },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
    featured: { type: Boolean, default: false },
    visibility: { type: String, enum: ['public', 'unlisted'], default: 'public' },
    upvoteCount: { type: Number, default: 0, min: 0 },
    linkedProduct: { type: Schema.Types.ObjectId, ref: 'Product' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

artworkSchema.index({ status: 1, visibility: 1, publishedAt: -1 });
artworkSchema.index({ status: 1, visibility: 1, upvoteCount: -1 });
artworkSchema.index({ featured: 1, status: 1 });
artworkSchema.index({ title: 'text', description: 'text', tags: 'text' });

artworkSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.originalPublicId;
    delete ret.__v;
    return ret;
  },
});

export const Artwork = model('Artwork', artworkSchema);
