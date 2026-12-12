import { Seo } from '@/lib/seo';

export default function Cart() {
  return (
    <>
      <Seo title="Cart" description="Review the items in your cart." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Your cart</h1>
      </section>
    </>
  );
}
