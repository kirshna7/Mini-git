import React from 'react';

export function Panel({ children, className = '' }) {
  return (
    <section
      className={[
        'flex flex-col bg-surface border border-border-subtle rounded-xl overflow-hidden',
        className,
      ].join(' ')}
    >
      {children}
    </section>
  );
}

export function PanelHeader({ title, subtitle, icon: Icon, actions, className = '' }) {
  return (
    <header
      className={[
        'min-h-[52px] flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-2.5',
        'border-b border-border-subtle bg-sidebar/60 shrink-0',
        className,
      ].join(' ')}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && <Icon className="w-4 h-4 text-lavender shrink-0" strokeWidth={1.75} />}
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold tracking-tight text-ink-primary truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-ink-muted truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
}
