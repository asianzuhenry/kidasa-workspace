import { forwardRef, type SelectHTMLAttributes } from 'react';
import clsx from 'clsx';
import { fieldClasses } from './Input';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={clsx(fieldClasses, 'pr-9', invalid && 'border-red-600 focus:border-red-600 focus:ring-red-600', className)}
      {...rest}
    >
      {children}
    </select>
  );
});
