import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

/**
 * Image pipeline
 * --------------
 * 1. The uploaded original is validated by decoding it with sharp (not by trusting the MIME type).
 * 2. The ORIGINAL is stored privately (Cloudinary `type: private` / local `uploads/private`)
 *    and is never returned by any API or served over HTTP.
 * 3. A watermarked, metadata-stripped PREVIEW (max 1600px) and THUMB (max 520px) are generated
 *    and stored publicly. Only these URLs are ever exposed.
 *
 * `getPrivateOriginalUrl` is reserved for a future verified-purchaser delivery module and is not
 * wired to any route in v1.
 */

export interface StoredImage {
  publicId: string;
  previewUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
}

export interface StoredImageWithOriginal extends StoredImage {
  originalPublicId: string;
}

const LOCAL_ROOT = path.resolve(process.cwd(), 'uploads');
const LOCAL_PUBLIC = path.join(LOCAL_ROOT, 'public');
const LOCAL_PRIVATE = path.join(LOCAL_ROOT, 'private');

if (env.useCloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export const localPublicDir = LOCAL_PUBLIC;

function escapeXml(text: string) {
  return text.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
}

function watermarkSvg(width: number, height: number, text: string, opacity: number): Buffer {
  const size = Math.max(14, Math.round(Math.min(width, height) / 14));
  const stepX = size * text.length * 0.75;
  const stepY = size * 5;
  const safe = escapeXml(text);
  const tiles: string[] = [];
  for (let y = 0, row = 0; y < height + stepY; y += stepY, row += 1) {
    for (let x = row % 2 ? -stepX / 2 : 0; x < width + stepX; x += stepX) {
      tiles.push(
        `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" transform="rotate(-28 ${x.toFixed(0)} ${y.toFixed(0)})">${safe}</text>`,
      );
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <g font-family="Helvetica, Arial, sans-serif" font-size="${size}" font-weight="700" letter-spacing="3"
         fill="#ffffff" fill-opacity="${opacity}" stroke="#0F1B3D" stroke-opacity="${opacity / 2}" stroke-width="0.6">${tiles.join('')}</g>
    </svg>`,
  );
}

async function derive(buffer: Buffer, maxSide: number, watermark: string, opacity: number) {
  const base = sharp(buffer, { failOn: 'error' })
    .rotate() // honour EXIF orientation, then metadata is dropped
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true });
  const resized = await base.toBuffer({ resolveWithObject: true });
  const { width, height } = resized.info;
  const out = await sharp(resized.data)
    .composite([{ input: watermarkSvg(width, height, watermark, opacity), top: 0, left: 0 }])
    .webp({ quality: 82 }) // re-encoded without EXIF/ICC/GPS metadata
    .toBuffer();
  return { data: out, width, height };
}

function uploadToCloudinary(buffer: Buffer, options: Record<string, unknown>): Promise<{ secure_url: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err || !result) return reject(err ?? new Error('Upload failed'));
      resolve(result as { secure_url: string });
    });
    stream.end(buffer);
  });
}

export async function storeImage(
  buffer: Buffer,
  folder: 'artworks' | 'products' | 'site',
  watermarkText: string,
  opts: { watermark?: boolean } = {},
): Promise<StoredImageWithOriginal> {
  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    throw new ApiError(400, 'The uploaded file is not a valid image', 'INVALID_IMAGE');
  }
  if (!meta.width || !meta.height || !['jpeg', 'png', 'webp'].includes(meta.format ?? '')) {
    throw new ApiError(400, 'Only JPEG, PNG or WebP images are allowed', 'INVALID_IMAGE');
  }
  if (meta.width * meta.height > 100_000_000) {
    throw new ApiError(400, 'Image dimensions are too large', 'INVALID_IMAGE');
  }

  const id = crypto.randomUUID();
  const mark = opts.watermark === false ? '' : watermarkText;
  const preview = mark
    ? await derive(buffer, 1600, mark, 0.28)
    : await (async () => {
        const r = await sharp(buffer).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        return { data: r.data, width: r.info.width, height: r.info.height };
      })();
  const thumb = mark
    ? await derive(buffer, 520, mark, 0.22)
    : { data: await sharp(buffer).rotate().resize({ width: 520, height: 520, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer() };

  const originalPublicId = `kidasa/${folder}/originals/${id}`;

  if (env.useCloudinary) {
    const [prev, th] = await Promise.all([
      uploadToCloudinary(preview.data, { public_id: `kidasa/${folder}/previews/${id}`, resource_type: 'image', type: 'upload', overwrite: false }),
      uploadToCloudinary(thumb.data, { public_id: `kidasa/${folder}/thumbs/${id}`, resource_type: 'image', type: 'upload', overwrite: false }),
      // Private original: not deliverable without a signed URL.
      uploadToCloudinary(buffer, { public_id: originalPublicId, resource_type: 'image', type: 'private', overwrite: false }),
    ]).then(([p, t]) => [p, t] as const);
    return { publicId: id, previewUrl: prev.secure_url, thumbUrl: th.secure_url, width: preview.width, height: preview.height, originalPublicId };
  }

  await Promise.all([
    fs.mkdir(path.join(LOCAL_PUBLIC, folder), { recursive: true }),
    fs.mkdir(path.join(LOCAL_PRIVATE, folder), { recursive: true }),
  ]);
  await Promise.all([
    fs.writeFile(path.join(LOCAL_PUBLIC, folder, `${id}.webp`), preview.data),
    fs.writeFile(path.join(LOCAL_PUBLIC, folder, `${id}-thumb.webp`), thumb.data),
    fs.writeFile(path.join(LOCAL_PRIVATE, folder, `${id}.${meta.format}`), buffer),
  ]);
  const base = env.PUBLIC_API_URL.replace(/\/$/, '');
  return {
    publicId: id,
    previewUrl: `${base}/uploads/${folder}/${id}.webp`,
    thumbUrl: `${base}/uploads/${folder}/${id}-thumb.webp`,
    width: preview.width,
    height: preview.height,
    originalPublicId: `${folder}/${id}.${meta.format}`,
  };
}

export async function deleteImage(publicId: string, folder: 'artworks' | 'products' | 'site', originalPublicId?: string) {
  try {
    if (env.useCloudinary) {
      await Promise.all([
        cloudinary.uploader.destroy(`kidasa/${folder}/previews/${publicId}`),
        cloudinary.uploader.destroy(`kidasa/${folder}/thumbs/${publicId}`),
        cloudinary.uploader.destroy(originalPublicId ?? `kidasa/${folder}/originals/${publicId}`, { type: 'private' }),
      ]);
      return;
    }
    await Promise.allSettled([
      fs.rm(path.join(LOCAL_PUBLIC, folder, `${publicId}.webp`)),
      fs.rm(path.join(LOCAL_PUBLIC, folder, `${publicId}-thumb.webp`)),
      ...(originalPublicId ? [fs.rm(path.join(LOCAL_PRIVATE, originalPublicId))] : []),
    ]);
  } catch {
    /* orphaned assets are not fatal */
  }
}

/** Reserved for the future verified-purchaser digital delivery module. Not routed in v1. */
export function getPrivateOriginalUrl(originalPublicId: string): string {
  if (!env.useCloudinary) throw new ApiError(501, 'Private delivery requires Cloudinary', 'NOT_IMPLEMENTED');
  return cloudinary.url(originalPublicId, {
    type: 'private',
    sign_url: true,
    secure: true,
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}
