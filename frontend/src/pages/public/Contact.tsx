import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage } from '@/lib/api';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { Button, FormField, Input, Textarea, useToast } from '@/components/ui';

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name'),
  email: z.string().trim().email('Enter a valid email address'),
  subject: z.string().trim().max(160).optional(),
  message: z.string().trim().min(10, 'Please write a little more (at least 10 characters)').max(4000, 'Message is too long'),
});
type Values = z.infer<typeof schema>;

const SOCIAL_LABELS: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', x: 'X', tiktok: 'TikTok', youtube: 'YouTube' };

export default function Contact() {
  const { settings } = usePublicSettings();
  const toast = useToast();
  const c = settings.contact;
  const socials = Object.entries(settings.social ?? {}).filter(([, v]) => !!v);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const send = useMutation({
    mutationFn: (values: Values) => api.post('/contact', values),
    onSuccess: () => {
      toast.success('Message sent. Thank you, we will be in touch soon.');
      reset();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const whatsapp = c.whatsappNumber ? buildWhatsAppUrl(c.whatsappNumber, 'Hello KIDASA WORKSPACE, I would like to get in touch.') : undefined;

  return (
    <>
      <Seo title="Contact" description="Get in touch with KIDASA WORKSPACE about artwork, prints and commissions." />
      <section className="bg-ivory">
        <div className="container py-14 md:py-20">
          <p className="eyebrow">Contact</p>
          <h1 className="mt-3">Let&rsquo;s talk about your story</h1>
          <p className="mt-4 max-w-xl text-charcoal/80">Ask about a piece, request a commission or just say hello. WhatsApp is the fastest way to reach the artist.</p>
        </div>
      </section>

      <section className="container grid gap-14 py-14 md:grid-cols-[1fr_1.3fr] md:py-20">
        <div className="space-y-8">
          {whatsapp && (
            <div>
              <h2 className="font-body text-lg font-semibold text-navy">Message on WhatsApp</h2>
              <p className="mt-2 text-sm text-muted">Usually the quickest way to get a reply.</p>
              <div className="mt-4"><WhatsAppButton href={whatsapp} variant="primary" size="lg" label="Chat on WhatsApp" /></div>
            </div>
          )}
          <ul className="space-y-4 text-sm">
            {c.email && <li className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 text-navy" aria-hidden="true" /><a href={`mailto:${c.email}`} className="text-navy underline underline-offset-4">{c.email}</a></li>}
            {c.phone && <li className="flex items-start gap-3"><Phone className="mt-0.5 h-4 w-4 text-navy" aria-hidden="true" /><a href={`tel:${c.phone.replace(/\s/g, '')}`} className="text-navy underline underline-offset-4">{c.phone}</a></li>}
            {c.address && <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-4 w-4 text-navy" aria-hidden="true" /><span className="whitespace-pre-line">{c.address}</span></li>}
          </ul>
          {socials.length > 0 && (
            <div>
              <h2 className="font-body text-lg font-semibold text-navy">Follow along</h2>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {socials.map(([key, url]) => (
                  <li key={key}>
                    <a href={url as string} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-navy underline underline-offset-4">
                      {SOCIAL_LABELS[key] ?? key} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!whatsapp && !c.email && !c.phone && !socials.length && <p className="text-sm text-muted">Contact details will be added soon. In the meantime, use the form.</p>}
        </div>

        <form onSubmit={handleSubmit((v) => send.mutate(v))} noValidate className="space-y-5 border border-muted-border bg-white p-6 md:p-8">
          <h2 className="font-body text-lg font-semibold text-navy">Send a message</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Name" required error={errors.name?.message}><Input autoComplete="name" {...register('name')} /></FormField>
            <FormField label="Email" required error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></FormField>
          </div>
          <FormField label="Subject" error={errors.subject?.message}><Input {...register('subject')} /></FormField>
          <FormField label="Message" required error={errors.message?.message}><Textarea rows={6} {...register('message')} /></FormField>
          <Button type="submit" size="lg" loading={send.isPending}>Send message</Button>
        </form>
      </section>
    </>
  );
}
