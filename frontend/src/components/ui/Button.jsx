import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-lavender text-[#121316] font-medium hover:bg-lavender-hover border border-transparent',
  secondary:
    'bg-elevated text-ink-primary hover:bg-subtle border border-border-default hover:border-[#3e4352]',
  ghost:
    'bg-transparent text-ink-secondary hover:text-ink-primary hover:bg-elevated/70 border border-transparent',
  danger:
    'bg-diff-del-bg text-diff-del hover:bg-diff-del/15 border border-diff-del/25',
};

const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-3.5 text-[13px] gap-2 rounded-lg',
};

export function Button({
  children,
  variant = 'secondary',
  size = 'sm',
  icon: Icon,
  iconRight: IconRight,
  loading = false,
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap select-none font-medium',
        'transition-colors duration-150 ease-out cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender',
        'disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none',
        VARIANTS[variant] ?? VARIANTS.secondary,
        SIZES[size] ?? SIZES.sm,
        className,
      ].join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" strokeWidth={1.75} />
      ) : (
        Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      )}
      {children && <span>{children}</span>}
      {!loading && IconRight && (
        <IconRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      )}
    </button>
  );
}
