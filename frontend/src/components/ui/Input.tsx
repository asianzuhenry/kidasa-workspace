import { forwardRef, type InputHTMLAttributes } from 'react';
import clsx from 'clsx';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const fieldClasses =
  'block w-full rounded border-muted-border bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-muted/80 shadow-none transition-colors focus:border-navy focus:ring-1 focus:ring-navy disabled:bg-ivory disabled:text-muted';

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={clsx(fieldClasses, invalid && 'border-red-600 focus:border-red-600 focus:ring-red-600', className)}
      {...rest}
    />
  );
});
