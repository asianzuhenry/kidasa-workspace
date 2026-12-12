import { Seo } from '@/lib/seo';

export default function Account() {
  return (
    <>
      <Seo title="My account" description="Manage your profile." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">My account</h1>
      </section>
    </>
  );
}
