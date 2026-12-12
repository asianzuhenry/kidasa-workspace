import { Schema, model } from 'mongoose';

const settingsSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    brand: {
      name: { type: String, default: 'KIDASA WORKSPACE' },
      tagline: { type: String, default: 'Your Story, Painted.' },
      logoUrl: { type: String, default: '' },
      watermarkText: { type: String, default: 'KIDASA WORKSPACE' },
    },
    home: {
      heroHeadline: { type: String, default: 'Your Story, Painted.' },
      heroIntro: {
        type: String,
        default: 'An artistic workspace and online gallery of original work, prints and commissions.',
      },
      heroImage: { type: String, default: '' },
      ctaText: { type: String, default: 'Step into the workspace and find the piece that tells your story.' },
    },
    about: {
      bio: { type: String, default: '' },
      journey: { type: String, default: '' },
      philosophy: { type: String, default: '' },
      disciplines: { type: [String], default: [] },
      achievements: { type: [String], default: [] },
      portraitUrl: { type: String, default: '' },
    },
    contact: {
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      whatsappNumber: { type: String, default: '' },
      address: { type: String, default: '' },
    },
    social: {
      instagram: { type: String, default: '' },
      facebook: { type: String, default: '' },
      x: { type: String, default: '' },
      tiktok: { type: String, default: '' },
      youtube: { type: String, default: '' },
    },
    featuredArtworkIds: [{ type: Schema.Types.ObjectId, ref: 'Artwork' }],
    featuredProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    // Super-admin-only configuration.
    security: {
      allowRegistration: { type: Boolean, default: true },
      paymentMethods: { type: [String], default: ['manual'] },
    },
  },
  { timestamps: true },
);

export const WebsiteSettings = model('WebsiteSettings', settingsSchema);

export async function getSettings() {
  const existing = await WebsiteSettings.findOne({ key: 'main' });
  if (existing) return existing;
  return WebsiteSettings.create({ key: 'main' });
}
