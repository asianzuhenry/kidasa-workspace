import { Minus, Plus } from 'lucide-react';
import clsx from 'clsx';

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  size?: 'sm' | 'md';
  label?: string;
}

export function QuantityStepper({ value, onChange, min = 1, max = 99, disabled, size = 'md', label = 'Quantity' }: QuantityStepperProps) {
  const btn = clsx('flex items-center justify-center text-navy hover:bg-ivory disabled:opacity-40 disabled:pointer-events-none', size === 'sm' ? 'h-8 w-8' : 'h-10 w-10');
  return (
    <div role="group" aria-label={label} className="inline-flex items-center border border-muted-border bg-white">
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={disabled || value <= min} aria-label="Decrease quantity">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span className={clsx('min-w-8 text-center text-sm tabular-nums', size === 'sm' ? 'px-1' : 'px-2')} aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={disabled || value >= max} aria-label="Increase quantity">
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
