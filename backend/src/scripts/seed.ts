import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import { env } from '../config/env';
import { connectDb, disconnectDb } from '../config/db';
import { logger } from '../config/logger';
import { User, Artwork, ArtworkCategory, ProductCategory, Product, PRODUCT_TYPES, getSettings } from '../models';
import { storeImage } from '../services/images';
import { toSlug } from '../utils/helpers';
import { ensureSuperAdmin } from './createSuperAdmin';

/**
 * Development seed.
 *  - Creates the super administrator (from env) if none exists.
 *  - Creates categories, sample artwork, sample products and default site settings.
 *  - Sample artwork is procedurally generated abstract art, tagged "sample", so it is clearly
 *    distinguishable from real client work. Remove it from the dashboard before launch.
 *
 * Flags: --reset  wipes sample content (tag "sample") before seeding
 *        --no-sample  only creates the super admin, categories and settings
 */

const args = new Set(process.argv.slice(2));

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PALETTES = [
  ['#0F1B3D', '#C6E02B', '#F6F2E8', '#1B2B5E', '#E9EFB8'],
  ['#F6F2E8', '#0F1B3D', '#C6E02B', '#7A7D85', '#25262B'],
  ['#1B2B5E', '#F1F8C9', '#C6E02B', '#FFFDF8', '#0A1230'],
  ['#25262B', '#C6E02B', '#FFFDF8', '#B3CC1F', '#0F1B3D'],
];

function sampleArtSvg(seed: number, w = 1600, h = 2000): Buffer {
  const r = rng(seed * 9973 + 17);
  const pal = PALETTES[seed % PALETTES.length];
  const shapes: string[] = [`<rect width="${w}" height="${h}" fill="${pal[seed % 2 ? 2 : 0]}"/>`];
  const count = 14 + Math.floor(r() * 10);
  for (let i = 0; i < count; i += 1) {
    const c = pal[Math.floor(r() * pal.length)];
    const op = (0.35 + r() * 0.6).toFixed(2);
    const kind = Math.floor(r() * 3);
    const x = r() * w;
    const y = r() * h;
    const size = 120 + r() * 520;
    if (kind === 0) shapes.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(size / 2).toFixed(0)}" fill="${c}" fill-opacity="${op}"/>`);
    else if (kind === 1) shapes.push(`<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${size.toFixed(0)}" height="${(size * (0.3 + r())).toFixed(0)}" fill="${c}" fill-opacity="${op}" transform="rotate(${(r() * 60 - 30).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"/>`);
    else shapes.push(`<path d="M ${x.toFixed(0)} ${y.toFixed(0)} C ${(x + size).toFixed(0)} ${(y - size).toFixed(0)}, ${(x + size * 1.5).toFixed(0)} ${(y + size).toFixed(0)}, ${(x + size * 2).toFixed(0)} ${y.toFixed(0)}" stroke="${c}" stroke-opacity="${op}" stroke-width="${(8 + r() * 40).toFixed(0)}" fill="none" stroke-linecap="round"/>`);
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${shapes.join('')}</svg>`);
}

const ARTWORKS = [
  { title: 'Sample — Harvest Light', cat: 'Abstract', tags: ['sample', 'abstract', 'light'], featured: true },
  { title: 'Sample — River Memory', cat: 'Landscape', tags: ['sample', 'landscape', 'water'], featured: true },
  { title: 'Sample — Quiet Morning', cat: 'Abstract', tags: ['sample', 'calm'], featured: true },
  { title: 'Sample — Market Day', cat: 'Portrait', tags: ['sample', 'people', 'colour'], featured: false },
  { title: 'Sample — Lake Dusk', cat: 'Landscape', tags: ['sample', 'landscape', 'dusk'], featured: false },
  { title: 'Sample — Threads of Home', cat: 'Mixed Media', tags: ['sample', 'texture'], featured: false },
  { title: 'Sample — Rhythm in Blue', cat: 'Abstract', tags: ['sample', 'blue', 'rhythm'], featured: true },
  { title: 'Sample — The Long Road', cat: 'Landscape', tags: ['sample', 'journey'], featured: false },
];

const PRODUCTS = [
  { name: 'Sample — Original canvas "Harvest Light"', type: 'original', cat: 'Original Artwork', price: 1200000, qty: 1, art: 0, featured: true },
  { name: 'Sample — Fine art print A3', type: 'print', cat: 'Art Prints', price: 120000, qty: 25, art: 1, featured: true },
  { name: 'Sample — Fine art print A2', type: 'print', cat: 'Art Prints', price: 220000, qty: 15, art: 6, featured: true },
  { name: 'Sample — Custom portrait commission', type: 'commission', cat: 'Commissions', price: 450000, qty: 0, art: 3, featured: false, made: true },
];

async function main() {
  await connectDb();
  const result = await ensureSuperAdmin().catch((e) => {
    logger.warn(`Super admin not created: ${e.message}`);
    return null;
  });
  if (result === 'created') logger.info(`Super administrator created: ${env.SUPER_ADMIN_EMAIL}`);
  if (result === 'exists') logger.info('Super administrator already exists');

  await getSettings();

  const artCats: Record<string, string> = {};
  for (const [i, name] of ['Abstract', 'Landscape', 'Portrait', 'Mixed Media'].entries()) {
    const doc = await ArtworkCategory.findOneAndUpdate({ slug: toSlug(name) }, { $setOnInsert: { name, slug: toSlug(name), order: i } }, { upsert: true, new: true });
    artCats[name] = doc.id;
  }
  const prodCats: Record<string, string> = {};
  for (const [i, name] of ['Original Artwork', 'Art Prints', 'Commissions'].entries()) {
    const doc = await ProductCategory.findOneAndUpdate({ slug: toSlug(name) }, { $setOnInsert: { name, slug: toSlug(name), order: i } }, { upsert: true, new: true });
    prodCats[name] = doc.id;
  }

  if (args.has('--no-sample')) {
    logger.info('Skipping sample content (--no-sample)');
    return;
  }

  if (args.has('--reset')) {
    const sample = await Artwork.find({ tags: 'sample' }).select('_id');
    await Artwork.deleteMany({ _id: { $in: sample.map((a) => a._id) } });
    await Product.deleteMany({ name: /^Sample —/ });
    logger.info('Removed existing sample content');
  }

  const artworkIds: string[] = [];
  for (const [i, a] of ARTWORKS.entries()) {
    const slug = toSlug(a.title);
    const existing = await Artwork.findOne({ slug });
    if (existing) {
      artworkIds.push(existing.id);
      continue;
    }
    const png = await sharp(sampleArtSvg(i + 1)).png().toBuffer();
    const stored = await storeImage(png, 'artworks', 'SAMPLE · KIDASA WORKSPACE');
    const doc = await Artwork.create({
      title: a.title,
      slug,
      description: 'Procedurally generated development sample. Replace with real artwork from the dashboard.',
      category: artCats[a.cat],
      tags: a.tags,
      image: { publicId: stored.publicId, previewUrl: stored.previewUrl, thumbUrl: stored.thumbUrl, width: stored.width, height: stored.height },
      originalPublicId: stored.originalPublicId,
      createdOn: new Date(Date.now() - (i + 1) * 86400000 * 12),
      publishedAt: new Date(Date.now() - (i + 1) * 86400000 * 3),
      status: 'published',
      featured: a.featured,
      upvoteCount: 0,
    });
    artworkIds.push(doc.id);
  }

  for (const p of PRODUCTS) {
    const slug = toSlug(p.name);
    if (await Product.exists({ slug })) continue;
    const art = await Artwork.findById(artworkIds[p.art]);
    await Product.create({
      name: p.name,
      slug,
      description: 'Development sample product. Replace with real products from the dashboard.',
      type: p.type as (typeof PRODUCT_TYPES)[number],
      category: prodCats[p.cat],
      images: art ? [art.image] : [],
      price: p.price,
      inventory: { tracked: !p.made, quantity: p.qty },
      availability: p.made ? 'made_to_order' : 'available',
      status: 'published',
      featured: p.featured,
      linkedArtwork: art?._id,
    });
  }

  if (!env.isProd) {
    // Convenience accounts for local development ONLY. Never created in production.
    const demo = [
      { name: 'Demo Editor', email: 'editor@kidasa.test', role: 'editor' as const },
      { name: 'Demo Customer', email: 'customer@kidasa.test', role: 'user' as const },
    ];
    for (const d of demo) {
      if (await User.exists({ email: d.email })) continue;
      await User.create({ ...d, passwordHash: await bcrypt.hash('Password123', env.BCRYPT_COST) });
      logger.info(`Dev account created: ${d.email} / Password123`);
    }
  }

  logger.info('Seed complete');
}

main()
  .catch((err) => {
    logger.error(`Seed failed: ${err?.stack ?? err}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
