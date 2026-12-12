import { Seo } from '@/lib/seo';

export default function Checkout() {
  return (
    <>
      <Seo title="Checkout" description="Complete your order." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Checkout</h1>
      </section>
    </>
  );
}
