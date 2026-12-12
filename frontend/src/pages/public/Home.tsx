import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { useFeaturedArtworks, useFeaturedProducts, usePopularArtworks } from '@/hooks/useCatalog';
import { ArtworkGrid, ArtworkGridSkeleton } from '@/components/art/ArtworkGrid';
import { ProtectedImage } from '@/components/art/ProtectedImage';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { Reveal } from '@/components/art/Reveal';
import { SectionHeading } from '@/components/art/SectionHeading';
import { ProductCard } from '@/components/shop/ProductCard';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { Tagline } from '@/components/brand/Tagline';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { truncate } from '@/lib/format';

export default function Home() {
  const { settings } = usePublicSettings();
  const featured = useFeaturedArtworks(6);
  const popular = usePopularArtworks(6);
  const products = useFeaturedProducts(4);

  const headline = settings.home.heroHeadline?.trim() || 'Your Story, Painted.';
  const intro = settings.home.heroIntro;
  const hero = featured.data?.[0];
  const heroSrc = settings.home.heroImage || hero?.image.previewUrl;
  const wa = settings.contact.whatsappNumber;
  const about = settings.about.bio;

  return (
    <>
      <Seo description={intro} image={heroSrc} />

      {/* Hero */}
      <section className="bg-warm">
        <div className="container grid items-center gap-10 py-12 md:py-20 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-6 xl:col-span-5">
            <p className="eyebrow">{settings.brand.name ?? 'KIDASA WORKSPACE'}</p>
            <h1 className="mt-4 text-balance md:text-7xl">{headline}</h1>
            {intro && <p className="mt-6 max-w-md text-lg leading-relaxed text-charcoal/80">{intro}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to="/gallery" size="lg" rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}>
                Explore Gallery
              </Button>
              <Button to="/shop" size="lg" variant="outline">
                Explore Shop
              </Button>
            </div>
            {headline.toLowerCase() !== (settings.brand?.tagline?.trim() || 'Your Story, Painted.').toLowerCase() && <Tagline className="mt-10" />}
          </Reveal>

          <Reveal delay={120} className="lg:col-span-6 xl:col-span-7">
            {featured.isLoading && !settings.home.heroImage ? (
              <Skeleton className="aspect-[4/5] w-full lg:ml-auto lg:max-w-xl" />
            ) : heroSrc ? (
              <figure className="relative lg:ml-auto lg:max-w-xl xl:max-w-2xl">
                <div className="absolute -left-4 -top-4 hidden h-full w-full bg-lime-tint md:block" aria-hidden="true" />
                <div className="relative">
                  {hero && !settings.home.heroImage ? (
                    <Link to={`/gallery/${hero.slug}`} aria-label={`View ${hero.title}`}>
                      <ProtectedImage
                        src={hero.image.previewUrl}
                        alt={hero.title}
                        width={hero.image.width}
                        height={hero.image.height}
                        blurDataUrl={hero.image.blurDataUrl}
                        priority
                        sizes="(min-width:1024px) 50vw, 100vw"
                      />
                    </Link>
                  ) : (
                    <ProtectedImage src={heroSrc} alt={headline} ratio={4 / 5} priority />
                  )}
                </div>
                {hero && !settings.home.heroImage && (
                  <figcaption className="mt-3 flex items-baseline justify-between text-sm">
                    <span className="font-display text-navy">{hero.title}</span>
                    <Link to={`/gallery/${hero.slug}`} className="link-underline text-muted">
                      View artwork
                    </Link>
                  </figcaption>
                )}
              </figure>
            ) : null}
          </Reveal>
        </div>
      </section>

      {/* Featured */}
      <section className="section bg-ivory" aria-labelledby="featured-heading">
        <div className="container">
          <SectionHeading eyebrow="Curated" title="Featured artwork" to="/gallery?featured=true" linkLabel="View featured" />
          <span id="featured-heading" className="sr-only">Featured artwork</span>
          {featured.isLoading ? (
            <ArtworkGridSkeleton count={3} />
          ) : featured.isError ? (
            <ErrorState onRetry={() => void featured.refetch()} />
          ) : featured.data && featured.data.length > 0 ? (
            <ArtworkGrid artworks={featured.data} />
          ) : (
            <EmptyState title="Featured pieces are coming soon" description="Check the full gallery in the meantime." action={<Button to="/gallery" variant="outline">Browse the gallery</Button>} />
          )}
        </div>
      </section>

      {/* About intro */}
      <section className="section bg-warm" aria-labelledby="about-intro">
        <div className="container grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">The artist</p>
            <h2 id="about-intro" className="mt-2">About the studio</h2>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            {about ? (
              <p className="font-display text-xl leading-relaxed text-navy md:text-2xl">{truncate(about, 420)}</p>
            ) : (
              <p className="text-muted">The story of the studio is being written. Visit the gallery to see the work.</p>
            )}
            <Link to="/about" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-navy link-underline">
              Read the full story <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Popular */}
      <section className="section bg-ivory" aria-label="Popular artwork">
        <div className="container">
          <SectionHeading eyebrow="Most loved" title="Popular artwork" to="/gallery?sort=popular" />
          {popular.isLoading ? (
            <ArtworkGridSkeleton count={3} />
          ) : popular.isError ? (
            <ErrorState onRetry={() => void popular.refetch()} />
          ) : popular.data && popular.data.length > 0 ? (
            <ArtworkGrid artworks={popular.data} />
          ) : (
            <EmptyState title="No favourites yet" description="Upvote the artwork you love and it will appear here." />
          )}
        </div>
      </section>

      {/* Shop */}
      <section className="section bg-warm" aria-label="Shop highlights">
        <div className="container">
          <SectionHeading eyebrow="The shop" title="Shop highlights" to="/shop" linkLabel="Visit the shop" />
          {products.isLoading ? (
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4" aria-busy="true">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i}>
                  <Skeleton className="aspect-[4/5]" />
                  <Skeleton className="mt-3 h-5 w-2/3" />
                </div>
              ))}
            </div>
          ) : products.isError ? (
            <ErrorState onRetry={() => void products.refetch()} />
          ) : products.data && products.data.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-4">
              {products.data.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          ) : (
            <EmptyState title="The shop is being stocked" description="Originals, prints and commissions will appear here soon." />
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="section bg-navy text-warm" data-dark aria-labelledby="cta-heading">
        <div className="container text-center">
          <p className="eyebrow !text-lime">Commissions and enquiries</p>
          <h2 id="cta-heading" className="mx-auto mt-3 max-w-2xl !text-warm">
            {settings.home.ctaText && settings.home.ctaText !== 'Explore the gallery' ? settings.home.ctaText : "Let's paint your story together."}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-warm/70">
            Interested in an original, a print or a bespoke commission? Reach out directly and we will take it from there.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {wa && (
              <WhatsAppButton
                href={buildWhatsAppUrl(wa, 'Hello KIDASA WORKSPACE, I would like to enquire about your art.')}
                label="Chat on WhatsApp"
                variant="primary"
                size="lg"
              />
            )}
            <Button to="/contact" size="lg" variant="outline" className="!border-warm !text-warm hover:!bg-warm hover:!text-navy">
              Contact the studio
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
