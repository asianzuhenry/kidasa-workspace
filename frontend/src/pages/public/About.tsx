import { Seo } from '@/lib/seo';

export default function About() {
  return (
    <>
      <Seo title="About" description="The story behind KIDASA WORKSPACE." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">About the artist</h1>
      </section>
    </>
  );
}
