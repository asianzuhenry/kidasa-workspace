import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import clsx from 'clsx';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-lime text-navy hover:bg-lime-hover border border-transparent',
  secondary: 'bg-navy text-warm hover:bg-navy-700 border border-transparent',
  outline: 'border border-navy text-navy hover:bg-navy hover:text-warm bg-transparent',
  ghost: 'text-navy hover:bg-ivory border border-transparent bg-transparent',
  danger: 'bg-red-700 text-white hover:bg-red-800 border border-transparent',
};
export const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-11 px-6 text-sm',
  lg: 'h-13 min-h-[3.25rem] px-8 text-sm',
};

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export type ButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & {
    /** Render as a react-router Link */
    to?: LinkProps['to'];
    /** Render as an external anchor */
    href?: string;
  } & Pick<AnchorHTMLAttributes<HTMLAnchorElement>, 'target' | 'rel'>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth,
    leftIcon,
    rightIcon,
    className,
    children,
    to,
    href,
    disabled,
    type = 'button',
    target,
    rel,
    ...rest
  },
  ref,
) {
  const classes = clsx(
    'inline-flex items-center justify-center gap-2 font-medium tracking-wide transition-colors duration-200 select-none whitespace-nowrap',
    'disabled:opacity-50 disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:pointer-events-none',
    buttonVariants[variant],
    buttonSizes[size],
    fullWidth && 'w-full',
    className,
  );
  const content = (
    <>
      {loading ? <Spinner size="sm" label="Loading" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </>
  );

  if (to !== undefined) {
    return (
      <Link to={to} className={classes} aria-disabled={disabled || loading || undefined}>
        {content}
      </Link>
    );
  }
  if (href !== undefined) {
    return (
      <a
        href={href}
        className={classes}
        target={target}
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        aria-disabled={disabled || loading || undefined}
      >
        {content}
      </a>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
});
