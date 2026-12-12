import { forwardRef, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';
import { fieldClasses } from './Input';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className, rows = 4, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={clsx(fieldClasses, invalid && 'border-red-600 focus:border-red-600 focus:ring-red-600', className)}
      {...rest}
    />
  );
});
