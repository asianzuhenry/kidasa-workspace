import { env } from '../config/env';
import { getSettings } from '../models/WebsiteSettings';

export function buildWhatsAppUrl(number: string, message: string): string {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export async function getWhatsAppNumber(): Promise<string> {
  const settings = await getSettings();
  return settings.contact?.whatsappNumber || env.WHATSAPP_NUMBER || '';
}

export async function inquiryUrl(kind: 'artwork' | 'product', title: string, path: string): Promise<string | null> {
  const number = await getWhatsAppNumber();
  if (!number) return null;
  const link = `${env.CLIENT_URL.replace(/\/$/, '')}${path}`;
  const message =
    kind === 'artwork'
      ? `Hello KIDASA WORKSPACE, I'm interested in the artwork "${title}". ${link}`
      : `Hello KIDASA WORKSPACE, I'd like to enquire about "${title}" from your shop. ${link}`;
  return buildWhatsAppUrl(number, message);
}
