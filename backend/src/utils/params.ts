/** Express 5 types route params as string | string[]; routes here only use single values. */
export const p = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? ''));
