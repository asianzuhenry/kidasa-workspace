import { Brush, Heart, Palette, Sparkles, Users } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { Reveal } from '@/components/art/Reveal';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { Button } from '@/components/ui';

const benefits = [
  { icon: Heart, title: 'A calm space to express', text: 'Drawing and painting give feelings a place to go when words are hard to find.' },
  { icon: Sparkles, title: 'No experience needed', text: 'Sessions are about the process, not the result. There is no right or wrong way to make a mark.' },
  { icon: Users, title: 'Made with young people in mind', text: 'Relaxed, encouraging sessions where children and teenagers can explore colour, imagination and play.' },
  { icon: Palette, title: 'Creative and recreational', text: 'Time to slow down, enjoy making something, and leave feeling lighter.' },
];

export default function ArtTherapy() {
  const { settings } = usePublicSettings();
  const wa = settings.contact.whatsappNumber;

  return (
    <>
      <Seo
        title="Art Therapy"
        description="Art Therapy sessions at KIDASA WORKSPACE: guided drawing and painting for wellbeing and recreation, especially for young people."
      />

      <section className="bg-ivory">
        <div className="container py-14 md:py-24">
          <Reveal>
            <p className="eyebrow">Our services</p>
            <h1 className="mt-3 max-w-3xl">Art Therapy</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-charcoal/90">
              Special drawing and painting sessions that support mental wellbeing and offer a creative, recreational outlet,
              especially for young people. Your story does not always need words. Sometimes it needs paint.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {wa && (
                <WhatsAppButton
                  href={buildWhatsAppUrl(wa, 'Hello KIDASA WORKSPACE, I would like to know more about your Art Therapy sessions.')}
                  label="Ask about sessions"
                  variant="primary"
                  size="lg"
                />
              )}
              <Button to="/contact" size="lg" variant="outline">Send an enquiry</Button>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="container py-14 md:py-20" aria-labelledby="why-heading">
        <Reveal>
          <p className="eyebrow">Why art</p>
          <h2 id="why-heading" className="mt-2 max-w-2xl">Making art as a way to feel, think and breathe</h2>
        </Reveal>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2">
          {benefits.map((b, i) => (
            <Reveal key={b.title} delay={i * 0.05}>
              <li className="h-full border border-muted-border bg-white p-6">
                <b.icon className="h-6 w-6 text-navy" aria-hidden="true" />
                <h3 className="mt-4 text-xl">{b.title}</h3>
                <p className="mt-2 text-charcoal/90">{b.text}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="bg-ivory">
        <div className="container grid gap-8 py-14 md:grid-cols-[1fr_2fr] md:py-20">
          <Reveal>
            <p className="eyebrow">The sessions</p>
            <h2 className="mt-2">What to expect</h2>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="space-y-4 leading-relaxed text-charcoal/90">
              <p className="flex gap-3"><Brush className="mt-1 h-5 w-5 shrink-0 text-navy" aria-hidden="true" />
                Guided drawing and painting sessions in a friendly, unhurried setting, with all the materials you need.</p>
              <p>Each session invites people to explore colour, shape and imagery at their own pace. There is no pressure to be
                good at art, and nothing is judged. What matters is the time spent making.</p>
              <p>Sessions are especially suited to children and teenagers, and adults are welcome to ask about joining too.
                Ask us about how parents and guardians can be involved.</p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="container py-12 md:py-16">
        <Reveal>
          <p className="max-w-3xl border-l-4 border-lime pl-5 text-sm leading-relaxed text-muted">
            Art Therapy sessions at KIDASA WORKSPACE are a creative and recreational wellbeing service. They are not a
            substitute for medical or mental health treatment. If you or someone you know needs urgent help or is struggling,
            please contact a doctor, counsellor or local health service.
          </p>
        </Reveal>
      </section>

      <section className="section bg-navy text-warm" data-dark aria-labelledby="therapy-cta">
        <div className="container text-center">
          <p className="eyebrow !text-lime">Get involved</p>
          <h2 id="therapy-cta" className="mx-auto mt-3 max-w-2xl !text-warm">Interested in a session?</h2>
          <p className="mx-auto mt-4 max-w-xl text-warm/70">
            Get in touch to ask about dates, who sessions are for and how to book a place.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {wa && (
              <WhatsAppButton
                href={buildWhatsAppUrl(wa, 'Hello KIDASA WORKSPACE, I would like to book an Art Therapy session.')}
                label="Chat on WhatsApp"
                variant="primary"
                size="lg"
              />
            )}
            <Button to="/contact" size="lg" variant="outline" className="!border-warm !text-warm hover:!bg-warm hover:!text-navy">
              Contact the studio
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
