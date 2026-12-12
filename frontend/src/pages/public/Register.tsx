import { Seo } from '@/lib/seo';

export default function Register() {
  return (
    <>
      <Seo title="Create account" description="Register for a KIDASA WORKSPACE account." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Create an account</h1>
      </section>
    </>
  );
}
