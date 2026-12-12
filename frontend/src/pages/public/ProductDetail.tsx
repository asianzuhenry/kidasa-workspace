import { Seo } from '@/lib/seo';

export default function ProductDetail() {
  return (
    <>
      <Seo title="Product" description="Product details." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Product</h1>
      </section>
    </>
  );
}
