import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Seo } from '@/lib/seo';
import { useArtwork } from '@/hooks/useCatalog';
import { getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import { ProtectedImage } from '@/components/art/ProtectedImage';
import { UpvoteButton } from '@/components/art/UpvoteButton';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { ArtworkGrid } from '@/components/art/ArtworkGrid';
import { SectionHeading } from '@/components/art/SectionHeading';
import { Badge, ErrorState, Skeleton } from '@/components/ui';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import type { ArtworkCategory, Product } from '@/types/api';
import NotFound from './NotFound';

export default function ArtworkDetail() {
  const { slug } = useParams();
  const { data: artwork, isLoading, isError, error, refetch } = useArtwork(slug);
  const { settings } = usePublicSettings();
  const [active, setActive] = useState(0);

  useEffect(() => setActive(0), [slug]);

  if (isLoading) {
    return (
      <div className="container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr]" aria-busy="true">
        <Skeleton className="aspect-[4/5] w-full" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }
  if (isError) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 404) return <NotFound />;
    return <div className="container py-16"><ErrorState message={getErrorMessage(error)} onRetry={() => void refetch()} /></div>;
  }
  if (!artwork) return <NotFound />;

  const images = [artwork.image, ...(artwork.additionalImages ?? [])];
  const shown = images[active] ?? images[0];
  const category = typeof artwork.category === 'object' && artwork.category ? (artwork.category as ArtworkCategory) : null;
  const product = typeof artwork.linkedProduct === 'object' && artwork.linkedProduct ? (artwork.linkedProduct as Product) : null;
  const whatsappUrl =
    artwork.whatsappUrl ??
    (settings.contact.whatsappNumber
      ? buildWhatsAppUrl(settings.contact.whatsappNumber, `Hello KIDASA WORKSPACE, I'm interested in the artwork "${artwork.title}". ${window.location.href}`)
      : undefined);

  return (
    <>
      <Seo title={artwork.title} description={artwork.description?.slice(0, 155)} image={artwork.image.previewUrl} />
      <article className="container py-10 md:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-muted">
          <Link to="/gallery" className="hover:text-navy">Gallery</Link>
          {category && <> <span aria-hidden="true">/</span> <Link to={`/gallery?category=${category.slug}`} className="hover:text-navy">{category.name}</Link></>}
        </nav>

        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
          <div>
            <div className="bg-ivory p-4 md:p-10">
              <ProtectedImage src={shown.previewUrl} alt={`${artwork.title}${images.length > 1 ? `, view ${active + 1}` : ''}`} width={shown.width} height={shown.height} fit="contain" priority />
            </div>
            {images.length > 1 && (
              <ul className="mt-4 flex flex-wrap gap-3" aria-label="Artwork views">
                {images.map((img, i) => (
                  <li key={img.publicId ?? i}>
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      aria-label={`Show view ${i + 1}`}
                      aria-current={i === active}
                      className={clsx('block h-20 w-16 overflow-hidden border-2 bg-ivory', i === active ? 'border-navy' : 'border-transparent hover:border-muted-border')}
                    >
                      <img src={img.thumbUrl} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} className="protected-img h-full w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">Previews are watermarked and shown at reduced resolution. Please enquire about the original or prints.</p>
          </div>

          <div className="lg:sticky lg:top-28 lg:self-start">
            <div className="flex flex-wrap items-center gap-2">
              {category && <p className="eyebrow">{category.name}</p>}
              {artwork.featured && <Badge tone="lime">Featured</Badge>}
            </div>
            <h1 className="mt-3 text-3xl md:text-4xl">{artwork.title}</h1>
            <p className="mt-3 text-sm text-muted">
              By KIDASA WORKSPACE{artwork.createdOn ? ` · Created ${formatDate(artwork.createdOn)}` : ''}
            </p>

            {artwork.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-charcoal/90">{artwork.description}</p>}

            {artwork.tags.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-1" aria-label="Tags">
                {artwork.tags.map((t) => (
                  <li key={t}><Link to={`/gallery?tag=${encodeURIComponent(t)}`} className="text-sm text-muted hover:text-navy">#{t}</Link></li>
                ))}
              </ul>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-muted-border pt-8">
              <UpvoteButton artworkId={artwork._id} count={artwork.upvoteCount} hasUpvoted={artwork.hasUpvoted} />
              {whatsappUrl && <WhatsAppButton href={whatsappUrl} />}
            </div>

            {product && product.availability !== 'hidden' && (
              <div className="mt-8 flex items-center justify-between gap-4 border border-muted-border bg-white p-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted">Available in the shop</p>
                  <Link to={`/shop/${product.slug}`} className="font-medium text-navy underline underline-offset-4">{product.name}</Link>
                </div>
                <p className="font-medium text-navy">{formatCurrency(product.price)}</p>
              </div>
            )}
          </div>
        </div>
      </article>

      {artwork.related && artwork.related.length > 0 && (
        <section className="bg-ivory">
          <div className="container py-14 md:py-20">
            <SectionHeading eyebrow="Continue exploring" title="Related artwork" to="/gallery" linkLabel="Full gallery" />
            <ArtworkGrid artworks={artwork.related.slice(0, 6)} />
          </div>
        </section>
      )}
    </>
  );
}
