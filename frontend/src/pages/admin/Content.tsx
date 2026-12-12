import { Seo } from '@/lib/seo';

export default function AdminContent() {
  return (
    <>
      <Seo title="Website content | Admin" noindex />
      <p className="eyebrow">Admin</p>
      <h1 className="mt-2 text-3xl md:text-4xl">Website content</h1>
    </>
  );
}
