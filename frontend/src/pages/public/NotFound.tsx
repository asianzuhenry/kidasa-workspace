import { Link } from 'react-router-dom';
import { Seo } from '@/lib/seo';

export default function NotFound() {
  return (
    <>
      <Seo title="Page not found" description="The page you are looking for does not exist." />
      <section className="container py-16 md:py-24">
        <p className="eyebrow">KIDASA WORKSPACE</p>
        <h1 className="mt-3">Page not found</h1>
        <p className="mt-4 max-w-md text-muted">The page you are looking for does not exist or has moved.</p>
        <Link to="/" className="mt-8 inline-block text-navy underline underline-offset-4">Back to home</Link>
      </section>
    </>
  );
}
