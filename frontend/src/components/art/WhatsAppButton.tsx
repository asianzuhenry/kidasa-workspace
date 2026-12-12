import { MessageCircle } from 'lucide-react';
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/Button';

export interface WhatsAppButtonProps {
  href: string;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

export function WhatsAppButton({ href, label = 'Enquire on WhatsApp', variant = 'outline', size = 'md', fullWidth, className }: WhatsAppButtonProps) {
  return (
    <Button
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      variant={variant}
      size={size}
      fullWidth={fullWidth}
      className={className}
      leftIcon={<MessageCircle className="h-4 w-4" aria-hidden="true" />}
    >
      {label}
    </Button>
  );
}
