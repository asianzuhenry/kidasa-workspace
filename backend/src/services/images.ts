import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

/**
 * Image pipeline
 * --------------
 * 1. The uploaded original is validated by decoding it with sharp (not by trusting the MIME type).
 * 2. The ORIGINAL is stored privately (R2 `private/` prefix, Cloudinary `type: private` or local `uploads/private`)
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

function r2Endpoint(jurisdiction?: string): string {
  return `https://${env.R2_ACCOUNT_ID}${jurisdiction ? `.${jurisdiction}` : ''}.r2.cloudflarestorage.com`;
}

const r2 = env.useR2
  ? new S3Client({
      region: 'auto',
      endpoint: r2Endpoint(env.R2_JURISDICTION),
      credentials: { accessKeyId: env.R2_ACCESS_KEY_ID!, secretAccessKey: env.R2_SECRET_ACCESS_KEY! },
    })
  : null;

function r2Put(key: string, body: Buffer, contentType: string, publicAsset: boolean) {
  const bucket = publicAsset ? env.R2_BUCKET! : env.R2_PRIVATE_BUCKET!;
  return r2!.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: publicAsset ? 'public, max-age=31536000, immutable' : 'private, no-store',
    }),
  );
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

  if (env.useR2) {
    // Previews/thumbs go to the PUBLIC bucket; originals go to a separate PRIVATE bucket (no public access).
    const ext = meta.format === 'jpeg' ? 'jpg' : meta.format;
    const origKey = `${folder}/${id}.${ext}`;
    await Promise.all([
      r2Put(`${folder}/${id}.webp`, preview.data, 'image/webp', true),
      r2Put(`${folder}/${id}-thumb.webp`, thumb.data, 'image/webp', true),
      r2Put(origKey, buffer, `image/${meta.format}`, false),
    ]);
    const base = env.R2_PUBLIC_URL!.replace(/\/$/, '');
    return {
      publicId: id,
      previewUrl: `${base}/${folder}/${id}.webp`,
      thumbUrl: `${base}/${folder}/${id}-thumb.webp`,
      width: preview.width,
      height: preview.height,
      originalPublicId: origKey,
    };
  }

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
    if (env.useR2) {
      const del = (Bucket: string, Key: string) => r2!.send(new DeleteObjectCommand({ Bucket, Key }));
      await Promise.allSettled([
        del(env.R2_BUCKET!, `${folder}/${publicId}.webp`),
        del(env.R2_BUCKET!, `${folder}/${publicId}-thumb.webp`),
        ...(originalPublicId ? [del(env.R2_PRIVATE_BUCKET!, originalPublicId)] : []),
      ]);
      return;
    }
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
export async function getPrivateOriginalUrl(originalPublicId: string): Promise<string> {
  if (env.useR2) {
    return getSignedUrl(r2!, new GetObjectCommand({ Bucket: env.R2_PRIVATE_BUCKET!, Key: originalPublicId }), { expiresIn: 300 });
  }
  if (!env.useCloudinary) throw new ApiError(501, 'Private delivery requires Cloudflare R2 or Cloudinary', 'NOT_IMPLEMENTED');
  return cloudinary.url(originalPublicId, {
    type: 'private',
    sign_url: true,
    secure: true,
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}

/**
 * Startup self-test for R2: writes and deletes a tiny object in each bucket and logs a clear result.
 * Never logs secrets (only the first 6 characters of the access key ID, to show which key is in use).
 */
export async function checkR2(log: { info: (m: string) => void; error: (m: string) => void }): Promise<void> {
  if (!env.useR2 || !r2) return;
  log.info(`R2: using access key ${env.R2_ACCESS_KEY_ID!.slice(0, 6)}… on account ${env.R2_ACCOUNT_ID!.slice(0, 6)}… (jurisdiction: ${env.R2_JURISDICTION || 'default'})`);
  const probe = async (client: S3Client, bucket: string) => {
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: '_healthcheck.txt', Body: Buffer.from('ok'), ContentType: 'text/plain' }));
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: '_healthcheck.txt' }));
  };
  for (const [label, bucket] of [['public', env.R2_BUCKET!], ['private', env.R2_PRIVATE_BUCKET!]] as const) {
    try {
      await probe(r2, bucket);
      log.info(`R2 ${label} bucket "${bucket}": write OK`);
    } catch (err) {
      const e = err as { name?: string; message?: string; $metadata?: { httpStatusCode?: number; requestId?: string } };
      log.error(`R2 ${label} bucket "${bucket}": FAILED (${e.name}: ${e.message}; http ${e.$metadata?.httpStatusCode ?? '?'}; request ${e.$metadata?.requestId ?? '?'})`);
      // Hint: try the other jurisdiction endpoints with the same credentials.
      for (const j of ['', 'eu', 'fedramp'].filter((x) => x !== (env.R2_JURISDICTION ?? ''))) {
        try {
          const alt = new S3Client({
            region: 'auto',
            endpoint: r2Endpoint(j),
            credentials: { accessKeyId: env.R2_ACCESS_KEY_ID!, secretAccessKey: env.R2_SECRET_ACCESS_KEY! },
          });
          await probe(alt, bucket);
          log.error(`R2 HINT: bucket "${bucket}" works via the ${j || 'default'} endpoint. Set R2_JURISDICTION=${j || '(empty)'} on the server.`);
          break;
        } catch {
          /* not this endpoint */
        }
      }
    }
  }
}
