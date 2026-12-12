import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api';
import type { WebsiteSettings } from '@/types/api';

export const DEFAULT_SETTINGS: WebsiteSettings = {
  brand: { name: 'KIDASA WORKSPACE', tagline: 'Your Story, Painted.' },
  home: {
    heroHeadline: 'Your Story, Painted.',
    heroIntro: 'Original artwork, prints and commissions from the KIDASA WORKSPACE studio.',
    ctaText: 'Explore the gallery',
  },
  about: {},
  contact: {},
  social: {},
  featuredArtworkIds: [],
  featuredProductIds: [],
};

/** Public site settings with graceful fallbacks if the API is unreachable or fields are missing. */
export function usePublicSettings() {
  const query = useQuery({
    queryKey: ['settings', 'public'],
    queryFn: () => unwrap<Partial<WebsiteSettings>>(api.get('/settings/public')),
    staleTime: 5 * 60_000,
  });
  const d = query.data;
  const settings: WebsiteSettings = {
    brand: { ...DEFAULT_SETTINGS.brand, ...d?.brand },
    home: { ...DEFAULT_SETTINGS.home, ...d?.home },
    about: { ...DEFAULT_SETTINGS.about, ...d?.about },
    contact: { ...DEFAULT_SETTINGS.contact, ...d?.contact },
    social: { ...DEFAULT_SETTINGS.social, ...d?.social },
    featuredArtworkIds: d?.featuredArtworkIds ?? [],
    featuredProductIds: d?.featuredProductIds ?? [],
  };
  return { settings, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch };
}
