import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import clsx from 'clsx';

export interface FormFieldProps {
  label: string;
  /** Message from react-hook-form: `errors.name?.message` */
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** A single Input / Textarea / Select (or any element accepting id + aria props) */
  children: ReactNode;
}

type InjectedProps = {
  id?: string;
  invalid?: boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
};

export function FormField({ label, error, hint, required, className, children }: FormFieldProps) {
  const auto = useId();
  const only = Children.count(children) === 1 && isValidElement(children) ? (children as ReactElement<InjectedProps>) : null;
  const id = only?.props.id ?? auto;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  const control = only
    ? cloneElement(only, {
        id,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
        ...(typeof only.type !== 'string' ? { invalid: !!error } : { 'aria-invalid': !!error || undefined }),
      } as InjectedProps)
    : children;

  return (
    <div className={clsx('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-navy">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-red-700">
            *
          </span>
        )}
      </label>
      {control}
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
