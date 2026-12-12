import { Seo } from '@/lib/seo';

export default function Login() {
  return (
    <>
      <Seo title="Log in" description="Sign in to your KIDASA WORKSPACE account." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Log in</h1>
      </section>
    </>
  );
}
