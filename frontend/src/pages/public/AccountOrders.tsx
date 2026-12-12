import { Seo } from '@/lib/seo';

export default function AccountOrders() {
  return (
    <>
      <Seo title="My orders" description="Your order history." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">My orders</h1>
      </section>
    </>
  );
}
