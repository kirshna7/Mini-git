import React from 'react';

export function StatCard({ label, value, hint, icon: Icon, accent = false, className = '' }) {
  return (
    <div
      className={[
        'bg-surface border border-border-subtle rounded-xl px-4 py-3.5',
        'flex items-start justify-between gap-3 transition-colors duration-150 hover:border-border-default',
        className,
      ].join(' ')}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-secondary truncate">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight text-ink-primary font-mono tabular-nums">
          {value}
        </p>
        {hint && <p className="mt-1 text-[11px] text-ink-muted truncate">{hint}</p>}
      </div>

      {Icon && (
        <div
          className={[
            'w-8 h-8 rounded-lg flex items-center justify-center border shrink-0',
            accent
              ? 'bg-lavender-soft border-lavender-border text-lavender'
              : 'bg-elevated border-border-subtle text-ink-secondary',
          ].join(' ')}
        >
          <Icon className="w-4 h-4" strokeWidth={1.75} />
        </div>
      )}
    </div>
  );
}
