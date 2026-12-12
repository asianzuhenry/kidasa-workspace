import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  invalid?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, invalid, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className={clsx('flex items-start gap-3', className)}>
      <input
        ref={ref}
        id={inputId}
        type="checkbox"
        aria-invalid={invalid || undefined}
        className="mt-0.5 h-4 w-4 rounded-sm border-muted-border text-navy focus:ring-navy"
        {...rest}
      />
      <label htmlFor={inputId} className="text-sm text-charcoal">
        {label}
      </label>
    </div>
  );
});
