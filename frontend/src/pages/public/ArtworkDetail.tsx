import { Seo } from '@/lib/seo';

export default function ArtworkDetail() {
  return (
    <>
      <Seo title="Artwork" description="Artwork details." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Artwork</h1>
      </section>
    </>
  );
}
