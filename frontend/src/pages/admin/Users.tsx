import { Seo } from '@/lib/seo';

export default function AdminUsers() {
  return (
    <>
      <Seo title="Users | Admin" noindex />
      <p className="eyebrow">Admin</p>
      <h1 className="mt-2 text-3xl md:text-4xl">Users</h1>
    </>
  );
}
