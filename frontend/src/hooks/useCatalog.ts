import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap, unwrapWithMeta } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { Artwork, ArtworkCategory, ArtworkTag, Product, ProductCategory } from '@/types/api';

export type Params = Record<string, string | number | boolean | undefined>;

function clean(params: Params): Params {
  const out: Params = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== false) out[k] = v;
  });
  return out;
}

export function useArtworkList(params: Params) {
  const { user } = useAuth();
  const p = clean(params);
  return useQuery({
    queryKey: ['artworks', 'list', p, user?._id ?? null],
    queryFn: () => unwrapWithMeta<Artwork[]>(api.get('/artworks', { params: p })),
    placeholderData: keepPreviousData,
  });
}

export function useFeaturedArtworks(limit = 6) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['artworks', 'featured', limit, user?._id ?? null],
    queryFn: () => unwrap<Artwork[]>(api.get('/artworks/featured', { params: { limit } })),
  });
}

export function usePopularArtworks(limit = 6) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['artworks', 'popular', limit, user?._id ?? null],
    queryFn: () => unwrap<Artwork[]>(api.get('/artworks/popular', { params: { limit } })),
  });
}

export function useArtworkCategories() {
  return useQuery({
    queryKey: ['artwork-categories'],
    queryFn: () => unwrap<ArtworkCategory[]>(api.get('/artwork-categories')),
    staleTime: 5 * 60_000,
  });
}

export function useArtworkTags() {
  return useQuery({
    queryKey: ['artwork-tags'],
    queryFn: () => unwrap<ArtworkTag[]>(api.get('/artwork-tags')),
    staleTime: 5 * 60_000,
  });
}

export function useArtwork(slug: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['artworks', 'detail', slug, user?._id ?? null],
    queryFn: () => unwrap<Artwork>(api.get(`/artworks/${slug}`)),
    enabled: !!slug,
    retry: false,
  });
}

export function useProductList(params: Params) {
  const p = clean(params);
  return useQuery({
    queryKey: ['products', 'list', p],
    queryFn: () => unwrapWithMeta<Product[]>(api.get('/products', { params: p })),
    placeholderData: keepPreviousData,
  });
}

export function useFeaturedProducts(limit = 4) {
  return useQuery({
    queryKey: ['products', 'featured', limit],
    queryFn: () => unwrap<Product[]>(api.get('/products/featured', { params: { limit } })),
  });
}

export function useProductCategories() {
  return useQuery({
    queryKey: ['product-categories'],
    queryFn: () => unwrap<ProductCategory[]>(api.get('/product-categories')),
    staleTime: 5 * 60_000,
  });
}

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['products', 'detail', slug],
    queryFn: () => unwrap<Product>(api.get(`/products/${slug}`)),
    enabled: !!slug,
    retry: false,
  });
}
