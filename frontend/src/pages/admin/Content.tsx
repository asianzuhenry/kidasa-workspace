import { useEffect, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { validateImage } from '@/components/admin/ImageDropzone';
import { PageHeader, Panel } from '@/components/admin/common';
import { Button, Checkbox, ErrorState, FormField, Input, Skeleton, Tabs, Textarea, useToast } from '@/components/ui';
import type { Artwork, Product, WebsiteSettings } from '@/types/api';

type Section = 'home' | 'about' | 'contact' | 'social' | 'featured' | 'system';
type AdminSettings = WebsiteSettings & { security?: { allowRegistration?: boolean; paymentMethods?: string[] } };

const lines = (v: string) => v.split('\n').map((s) => s.trim()).filter(Boolean);

function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (url: string) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = validateImage(file);
    if (problem) return toast.error(problem);
    const fd = new FormData();
    fd.append('image', file);
    setBusy(true);
    setProgress(0);
    try {
      const res = await unwrap<{ url: string }>(
        api.post('/admin/settings/upload', fd, { onUploadProgress: (ev) => setProgress(ev.total ? Math.round((ev.loaded / ev.total) * 100) : 0) }),
      );
      onChange(res.url);
      toast.success('Image uploaded. Remember to save your changes.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-navy">{label}</span>
      <div className="flex flex-wrap items-center gap-4">
        {value ? <img src={value} alt="" className="h-24 w-20 border border-muted-border object-cover" /> : <div className="flex h-24 w-20 items-center justify-center border border-dashed border-muted-border text-xs text-muted">None</div>}
        <div className="space-y-2">
          <label className="inline-flex cursor-pointer items-center border border-navy px-4 py-2 text-sm font-medium text-navy hover:bg-navy hover:text-warm focus-within:ring-2 focus-within:ring-navy">
            {busy ? `Uploading ${progress}%` : value ? 'Replace image' : 'Upload image'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => void pick(e)} />
          </label>
          {value && !busy && <div><button type="button" onClick={() => onChange('')} className="text-sm text-muted underline underline-offset-4 hover:text-navy">Remove</button></div>}
        </div>
      </div>
    </div>
  );
}

export default function AdminContent() {
  const { hasRole } = useAuth();
  const isSuper = hasRole('super_admin');
  const qc = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState<Section>('home');

  const settings = useQuery({ queryKey: ['admin', 'settings'], queryFn: () => unwrap<AdminSettings>(api.get('/admin/settings')) });
  const artworks = useQuery({ queryKey: ['admin', 'artworks', 'published-all'], queryFn: () => unwrap<Artwork[]>(api.get('/admin/artworks', { params: { status: 'published', limit: 100 } })), enabled: tab === 'featured' });
  const products = useQuery({ queryKey: ['admin', 'products', 'published-all'], queryFn: () => unwrap<Product[]>(api.get('/admin/products', { params: { status: 'published', limit: 100 } })), enabled: tab === 'featured' });

  // Draft state, seeded from the server.
  const [home, setHome] = useState({ heroHeadline: '', heroIntro: '', heroImage: '', ctaText: '' });
  const [about, setAbout] = useState({ bio: '', journey: '', philosophy: '', disciplines: '', achievements: '', portraitUrl: '' });
  const [contact, setContact] = useState({ email: '', phone: '', whatsappNumber: '', address: '' });
  const [social, setSocial] = useState({ instagram: '', facebook: '', x: '', tiktok: '', youtube: '' });
  const [featuredArtworks, setFeaturedArtworks] = useState<string[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<string[]>([]);
  const [system, setSystem] = useState({ watermarkText: '', allowRegistration: true });

  useEffect(() => {
    const s = settings.data;
    if (!s) return;
    setHome({ heroHeadline: s.home?.heroHeadline ?? '', heroIntro: s.home?.heroIntro ?? '', heroImage: s.home?.heroImage ?? '', ctaText: s.home?.ctaText ?? '' });
    setAbout({
      bio: s.about?.bio ?? '',
      journey: s.about?.journey ?? '',
      philosophy: s.about?.philosophy ?? '',
      disciplines: (s.about?.disciplines ?? []).join('\n'),
      achievements: (s.about?.achievements ?? []).join('\n'),
      portraitUrl: s.about?.portraitUrl ?? '',
    });
    setContact({ email: s.contact?.email ?? '', phone: s.contact?.phone ?? '', whatsappNumber: s.contact?.whatsappNumber ?? '', address: s.contact?.address ?? '' });
    setSocial({ instagram: s.social?.instagram ?? '', facebook: s.social?.facebook ?? '', x: s.social?.x ?? '', tiktok: s.social?.tiktok ?? '', youtube: s.social?.youtube ?? '' });
    setFeaturedArtworks((s.featuredArtworkIds ?? []).map(String));
    setFeaturedProducts((s.featuredProductIds ?? []).map(String));
    setSystem({ watermarkText: s.brand?.watermarkText ?? '', allowRegistration: s.security?.allowRegistration ?? true });
  }, [settings.data]);

  const done = () => {
    toast.success('Changes saved');
    void qc.invalidateQueries({ queryKey: ['admin', 'settings'] });
    void qc.invalidateQueries({ queryKey: ['settings', 'public'] });
    void qc.invalidateQueries({ queryKey: ['public-settings'] });
    void qc.invalidateQueries({ queryKey: ['artworks'] });
    void qc.invalidateQueries({ queryKey: ['products'] });
  };
  const failed = (e: unknown) => toast.error(getErrorMessage(e));

  const saveContent = useMutation({ mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings/content', body), onSuccess: done, onError: failed });
  const saveSystem = useMutation({ mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings/system', body), onSuccess: done, onError: failed });

  const toggleId = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const tabs = [
    { id: 'home', label: 'Homepage' },
    { id: 'about', label: 'About' },
    { id: 'contact', label: 'Contact' },
    { id: 'social', label: 'Social links' },
    { id: 'featured', label: 'Featured' },
    ...(isSuper ? [{ id: 'system', label: 'System' }] : []),
  ];

  return (
    <>
      <Seo title="Website content | Admin" noindex />
      <PageHeader title="Website content" description="Edit what visitors see on the homepage, About and Contact pages." />
      <Tabs ariaLabel="Content sections" idPrefix="content" value={tab} onChange={(id) => setTab(id as Section)} tabs={tabs} />

      <div className="mt-6 max-w-3xl">
        {settings.isLoading ? (
          <div className="space-y-4" aria-busy="true"><Skeleton className="h-12 w-full" /><Skeleton className="h-40 w-full" /></div>
        ) : settings.isError ? (
          <ErrorState message={getErrorMessage(settings.error)} onRetry={() => void settings.refetch()} />
        ) : (
          <>
            {tab === 'home' && (
              <Panel title="Homepage hero and call to action">
                <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveContent.mutate({ home }); }}>
                  <FormField label="Hero headline"><Input maxLength={140} value={home.heroHeadline} onChange={(e) => setHome({ ...home, heroHeadline: e.target.value })} /></FormField>
                  <FormField label="Hero introduction"><Textarea rows={3} maxLength={600} value={home.heroIntro} onChange={(e) => setHome({ ...home, heroIntro: e.target.value })} /></FormField>
                  <ImageField label="Hero image" value={home.heroImage} onChange={(url) => setHome({ ...home, heroImage: url })} />
                  <FormField label="Call-to-action text" hint="Shown above the WhatsApp button near the bottom of the homepage."><Textarea rows={2} maxLength={300} value={home.ctaText} onChange={(e) => setHome({ ...home, ctaText: e.target.value })} /></FormField>
                  <Button type="submit" loading={saveContent.isPending}>Save homepage</Button>
                </form>
              </Panel>
            )}

            {tab === 'about' && (
              <Panel title="About page">
                <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveContent.mutate({ about: { bio: about.bio, journey: about.journey, philosophy: about.philosophy, disciplines: lines(about.disciplines), achievements: lines(about.achievements), portraitUrl: about.portraitUrl } }); }}>
                  <ImageField label="Artist portrait" value={about.portraitUrl} onChange={(url) => setAbout({ ...about, portraitUrl: url })} />
                  <FormField label="Biography" hint="Separate paragraphs with a blank line."><Textarea rows={6} maxLength={6000} value={about.bio} onChange={(e) => setAbout({ ...about, bio: e.target.value })} /></FormField>
                  <FormField label="Artistic journey"><Textarea rows={6} maxLength={6000} value={about.journey} onChange={(e) => setAbout({ ...about, journey: e.target.value })} /></FormField>
                  <FormField label="Creative philosophy"><Textarea rows={5} maxLength={6000} value={about.philosophy} onChange={(e) => setAbout({ ...about, philosophy: e.target.value })} /></FormField>
                  <FormField label="Artistic disciplines" hint="One per line, for example Oil painting."><Textarea rows={4} value={about.disciplines} onChange={(e) => setAbout({ ...about, disciplines: e.target.value })} /></FormField>
                  <FormField label="Achievements and exhibitions" hint="One per line."><Textarea rows={5} value={about.achievements} onChange={(e) => setAbout({ ...about, achievements: e.target.value })} /></FormField>
                  <Button type="submit" loading={saveContent.isPending}>Save About page</Button>
                </form>
              </Panel>
            )}

            {tab === 'contact' && (
              <Panel title="Contact information">
                <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveContent.mutate({ contact }); }}>
                  <FormField label="Email"><Input type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></FormField>
                  <FormField label="Phone"><Input type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></FormField>
                  <FormField label="WhatsApp number" hint="Digits with country code, for example 256700000000. Used for every enquiry button on the site."><Input inputMode="tel" value={contact.whatsappNumber} onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })} /></FormField>
                  <FormField label="Address or location"><Textarea rows={2} maxLength={200} value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} /></FormField>
                  <Button type="submit" loading={saveContent.isPending}>Save contact details</Button>
                </form>
              </Panel>
            )}

            {tab === 'social' && (
              <Panel title="Social media links">
                <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveContent.mutate({ social }); }}>
                  {(['instagram', 'facebook', 'x', 'tiktok', 'youtube'] as const).map((k) => (
                    <FormField key={k} label={k === 'x' ? 'X' : k[0].toUpperCase() + k.slice(1)} hint="Full URL, including https://">
                      <Input type="url" placeholder="https://" value={social[k]} onChange={(e) => setSocial({ ...social, [k]: e.target.value })} />
                    </FormField>
                  ))}
                  <Button type="submit" loading={saveContent.isPending}>Save social links</Button>
                </form>
              </Panel>
            )}

            {tab === 'featured' && (
              <div className="space-y-6">
                <Panel title={`Featured artwork (${featuredArtworks.length}/24)`}>
                  <p className="mb-4 text-sm text-muted">Selected order is respected on the homepage. Artwork must also be marked as featured on its own page to appear in featured lists.</p>
                  {artworks.isLoading ? <Skeleton className="h-24 w-full" /> : (artworks.data ?? []).length === 0 ? <p className="text-sm text-muted">No published artwork yet.</p> : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {artworks.data!.map((a) => (
                        <li key={a._id}><Checkbox label={a.title} checked={featuredArtworks.includes(a._id)} onChange={() => toggleId(featuredArtworks, setFeaturedArtworks, a._id)} /></li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <Panel title={`Featured products (${featuredProducts.length}/24)`}>
                  {products.isLoading ? <Skeleton className="h-24 w-full" /> : (products.data ?? []).length === 0 ? <p className="text-sm text-muted">No published products yet.</p> : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {products.data!.map((p) => (
                        <li key={p._id}><Checkbox label={p.name} checked={featuredProducts.includes(p._id)} onChange={() => toggleId(featuredProducts, setFeaturedProducts, p._id)} /></li>
                      ))}
                    </ul>
                  )}
                </Panel>
                <Button loading={saveContent.isPending} disabled={featuredArtworks.length > 24 || featuredProducts.length > 24} onClick={() => saveContent.mutate({ featuredArtworkIds: featuredArtworks, featuredProductIds: featuredProducts })}>Save featured content</Button>
              </div>
            )}

            {tab === 'system' && isSuper && (
              <Panel title="System settings (super administrator only)">
                <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveSystem.mutate({ watermarkText: system.watermarkText.trim() || undefined, allowRegistration: system.allowRegistration }); }}>
                  <FormField label="Watermark text" hint="Applied to artwork and product previews uploaded from now on. Existing previews keep their watermark."><Input maxLength={40} value={system.watermarkText} onChange={(e) => setSystem({ ...system, watermarkText: e.target.value })} /></FormField>
                  <Checkbox label="Allow new customer registrations" checked={system.allowRegistration} onChange={(e) => setSystem({ ...system, allowRegistration: e.target.checked })} />
                  <div className="border border-muted-border bg-ivory p-4 text-sm">
                    <p className="font-medium text-navy">Payment methods</p>
                    <p className="mt-1 text-muted">Manual payment confirmation is active. MTN Mobile Money, Airtel Money and card payments are not yet available.</p>
                  </div>
                  <Button type="submit" loading={saveSystem.isPending}>Save system settings</Button>
                </form>
              </Panel>
            )}
          </>
        )}
      </div>
    </>
  );
}
