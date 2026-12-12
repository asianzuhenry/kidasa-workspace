import slugify from 'slugify';
import { Model } from 'mongoose';

export function toSlug(text: string): string {
  return slugify(text, { lower: true, strict: true, trim: true }) || 'item';
}

/** Generates a unique slug for a model, appending -2, -3... when taken. */
export async function uniqueSlug(
  model: Model<any>,
  text: string,
  excludeId?: string,
): Promise<string> {
  const base = toSlug(text);
  let candidate = base;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await model.exists({ slug: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    n += 1;
    candidate = `${base}-${n}`;
  }
  return candidate;
}

export function parsePagination(query: Record<string, unknown>, defaultLimit = 12, maxLimit = 60) {
  const page = Math.max(1, parseInt(String(query.page ?? '1'), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function pageMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

/** Escape user text for safe use inside a RegExp. */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Accepts "a, b, c" or a JSON array string or an array. */
export function parseList(value: unknown): string[] {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  const str = String(value).trim();
  if (str.startsWith('[')) {
    try {
      const arr = JSON.parse(str);
      if (Array.isArray(arr)) return arr.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      /* fall through */
    }
  }
  return str.split(',').map((s) => s.trim()).filter(Boolean);
}

export function parseBool(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
}
