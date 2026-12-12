import { Schema, model } from 'mongoose';

function makeCategorySchema() {
  return new Schema(
    {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
      description: { type: String, trim: true, maxlength: 400 },
      order: { type: Number, default: 0 },
    },
    { timestamps: true },
  );
}

export const ArtworkCategory = model('ArtworkCategory', makeCategorySchema());
export const ProductCategory = model('ProductCategory', makeCategorySchema());
