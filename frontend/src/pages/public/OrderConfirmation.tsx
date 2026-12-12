import { Seo } from '@/lib/seo';

export default function OrderConfirmation() {
  return (
    <>
      <Seo title="Order confirmation" description="Your order has been received." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Order confirmation</h1>
      </section>
    </>
  );
}
