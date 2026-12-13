import { Seo } from '@/lib/seo';
import { usePublicSettings } from '@/hooks/usePublicSettings';
import { Reveal } from '@/components/art/Reveal';
import { ProtectedImage } from '@/components/art/ProtectedImage';
import { Button } from '@/components/ui';

function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-4 leading-relaxed text-charcoal/90">
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">{p}</p>
      ))}
    </div>
  );
}

export default function About() {
  const { settings, isLoading } = usePublicSettings();
  const a = settings.about;
  const hasContent = !!(a.bio || a.journey || a.philosophy || a.disciplines?.length || a.achievements?.length);

  return (
    <>
      <Seo title="About" description={a.bio?.slice(0, 155) || 'The artist behind KIDASA WORKSPACE, their journey and creative philosophy.'} image={a.portraitUrl} />

      <section className="bg-ivory">
        <div className="container grid items-center gap-10 py-14 md:grid-cols-[1.2fr_1fr] md:py-24">
          <Reveal>
            <p className="eyebrow">About the artist</p>
            <h1 className="mt-3">Your Story, Painted.</h1>
            {a.bio ? <div className="mt-6 text-lg"><Prose text={a.bio} /></div> : !isLoading && <p className="mt-6 text-muted">The artist's biography will appear here soon.</p>}
          </Reveal>
          {a.portraitUrl && (
            <Reveal delay={0.1}>
              <ProtectedImage src={a.portraitUrl} alt="Portrait of the artist" ratio={4 / 5} priority />
            </Reveal>
          )}
        </div>
      </section>

      {a.journey && (
        <section className="container grid gap-8 py-14 md:grid-cols-[1fr_2fr] md:py-20">
          <Reveal><p className="eyebrow">The journey</p><h2 className="mt-2">Artistic journey</h2></Reveal>
          <Reveal delay={0.05}><Prose text={a.journey} /></Reveal>
        </section>
      )}

      {a.philosophy && (
        <section className="bg-navy text-warm" data-dark>
          <div className="container grid gap-8 py-14 md:grid-cols-[1fr_2fr] md:py-20">
            <Reveal><p className="eyebrow text-lime">Philosophy</p><h2 className="mt-2 text-warm">Creative philosophy</h2></Reveal>
            <Reveal delay={0.05}><div className="space-y-4 text-lg leading-relaxed text-warm/90">{a.philosophy.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div></Reveal>
          </div>
        </section>
      )}

      {(a.disciplines?.length || a.achievements?.length) ? (
        <section className="container grid gap-14 py-14 md:grid-cols-2 md:py-20">
          {a.disciplines && a.disciplines.length > 0 && (
            <Reveal>
              <p className="eyebrow">Practice</p>
              <h2 className="mt-2">Disciplines</h2>
              <ul className="mt-6 divide-y divide-muted-border border-y border-muted-border">
                {a.disciplines.map((d) => <li key={d} className="py-3">{d}</li>)}
              </ul>
            </Reveal>
          )}
          {a.achievements && a.achievements.length > 0 && (
            <Reveal delay={0.05}>
              <p className="eyebrow">Recognition</p>
              <h2 className="mt-2">Achievements and exhibitions</h2>
              <ul className="mt-6 divide-y divide-muted-border border-y border-muted-border">
                {a.achievements.map((d) => <li key={d} className="py-3">{d}</li>)}
              </ul>
            </Reveal>
          )}
        </section>
      ) : null}

      {!hasContent && !isLoading && (
        <section className="container pb-20 text-muted">Content for this page is managed from the dashboard under Website content.</section>
      )}

      <section className="bg-ivory">
        <div className="container flex flex-wrap items-center justify-between gap-6 py-14">
          <h2 className="max-w-lg">See the work for yourself.</h2>
          <div className="flex flex-wrap gap-3">
            <Button to="/gallery" size="lg">Explore the gallery</Button>
            <Button to="/contact" size="lg" variant="outline">Get in touch</Button>
          </div>
        </div>
      </section>
    </>
  );
}
