import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Tagline } from '@/components/brand/Tagline';
import { usePublicSettings } from '@/hooks/usePublicSettings';

const nav = [
  { to: '/gallery', label: 'Gallery' },
  { to: '/shop', label: 'Shop' },
  { to: '/art-therapy', label: 'Art Therapy' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

function Svg({ children, fill }: { children: ReactNode; fill?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill={fill ? 'currentColor' : 'none'}
      stroke={fill ? 'none' : 'currentColor'}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
const InstagramIcon = () => (
  <Svg>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.6" />
  </Svg>
);
const FacebookIcon = () => (
  <Svg>
    <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8.5c0-.3.2-.5.5-.5Z" />
  </Svg>
);
const XIcon = () => (
  <Svg>
    <path d="M4 4l16 16M20 4L4 20" />
  </Svg>
);
const YoutubeIcon = () => (
  <Svg>
    <rect x="2.5" y="5.5" width="19" height="13" rx="3.5" />
    <path d="M10 9.5v5l4.5-2.5-4.5-2.5Z" />
  </Svg>
);
const TikTokIcon = () => (
  <Svg fill>
    <path d="M16.6 3c.3 2.4 1.7 3.9 4 4v3.1c-1.5 0-2.9-.4-4-1.2v6.2a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.2a2.5 2.5 0 1 0 1.6 2.3V3h3.1Z" />
  </Svg>
);

export function Footer() {
  const { settings } = usePublicSettings();
  const { contact, social } = settings;
  const socials = [
    { href: social.instagram, label: 'Instagram', icon: <InstagramIcon /> },
    { href: social.facebook, label: 'Facebook', icon: <FacebookIcon /> },
    { href: social.x, label: 'X', icon: <XIcon /> },
    { href: social.tiktok, label: 'TikTok', icon: <TikTokIcon /> },
    { href: social.youtube, label: 'YouTube', icon: <YoutubeIcon /> },
  ].filter((s) => !!s.href);

  return (
    <footer className="mt-24 border-t border-muted-border bg-ivory">
      <div className="container grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo heightClass="h-32" />
          <Tagline className="mt-4 text-xl" />
          <p className="mt-3 max-w-sm text-sm text-muted">Original artwork, limited prints and commissions, made in Uganda.</p>
        </div>

        <nav aria-label="Footer" className="md:col-span-3">
          <p className="eyebrow">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {nav.map((n) => (
              <li key={n.to}>
                <Link to={n.to} className="text-charcoal hover:text-navy hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <p className="eyebrow">Contact</p>
          <ul className="mt-4 space-y-2.5 text-sm text-charcoal">
            {contact.email && (
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
                <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a>
              </li>
            )}
            {contact.phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted" aria-hidden="true" />
                <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:underline">{contact.phone}</a>
              </li>
            )}
            {contact.address && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-muted" aria-hidden="true" />
                <span>{contact.address}</span>
              </li>
            )}
            {!contact.email && !contact.phone && !contact.address && (
              <li><Link to="/contact" className="hover:underline">Send us a message</Link></li>
            )}
          </ul>
          {socials.length > 0 && (
            <ul className="mt-5 flex gap-2" aria-label="Social media">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="flex h-9 w-9 items-center justify-center border border-muted-border text-navy hover:border-navy hover:bg-navy hover:text-warm">
                    {s.icon}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-muted-border">
        <div className="container flex flex-col gap-2 py-5 text-xs text-muted sm:flex-row sm:justify-between">
          <p>&copy; {new Date().getFullYear()} KIDASA WORKSPACE. All rights reserved.</p>
          <p>All artwork is protected by copyright. Images may not be copied or reproduced.</p>
        </div>
      </div>
    </footer>
  );
}
