import { Helmet } from 'react-helmet-async';

export const SITE_NAME = 'KIDASA WORKSPACE';
const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '');
const DEFAULT_DESCRIPTION =
  'KIDASA WORKSPACE is an artist portfolio, art gallery and shop. Original artwork, prints and commissions. Your Story, Painted.';

interface SeoProps {
  title?: string;
  description?: string;
  image?: string;
  noindex?: boolean;
}

export function Seo({ title, description = DEFAULT_DESCRIPTION, image, noindex }: SeoProps) {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | Your Story, Painted.`;
  const abs = image && image.startsWith('/') && SITE_URL ? `${SITE_URL}${image}` : image;
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
      {abs && <meta property="og:image" content={abs} />}
      <meta name="twitter:card" content={abs ? 'summary_large_image' : 'summary'} />
      {noindex && <meta name="robots" content="noindex,nofollow" />}
    </Helmet>
  );
}
