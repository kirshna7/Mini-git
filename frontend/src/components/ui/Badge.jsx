import React from 'react';

const BADGE_VARIANTS = {
  neutral: 'bg-elevated text-ink-secondary border-border-default',
  accent: 'bg-lavender-soft text-lavender border-lavender-border',
  added: 'bg-diff-add-bg text-diff-add border-diff-add/25',
  removed: 'bg-diff-del-bg text-diff-del border-diff-del/25',
  warning: 'bg-warn-bg text-warn border-warn/25',
};

export function Badge({
  children,
  variant = 'neutral',
  mono = false,
  className = '',
}) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border leading-tight',
        mono ? 'font-mono' : '',
        BADGE_VARIANTS[variant] ?? BADGE_VARIANTS.neutral,
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
