import React from 'react';

export function Kbd({ children, className = '' }) {
  return (
    <kbd
      className={[
        'inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-medium',
        'text-ink-muted bg-canvas border border-border-default rounded',
        className,
      ].join(' ')}
    >
      {children}
    </kbd>
  );
}
