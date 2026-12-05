import React from 'react';
import { Loader2 } from 'lucide-react';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  loading = false,
  compact = false,
  className = '',
}) {
  return (
    <div
      className={[
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-7' : 'px-6 py-12',
        className,
      ].join(' ')}
    >
      {loading ? (
        <div className="w-9 h-9 rounded-lg bg-elevated border border-border-subtle flex items-center justify-center mb-3">
          <Loader2 className="w-4 h-4 text-lavender animate-spin" strokeWidth={1.75} />
        </div>
      ) : (
        Icon && (
          <div
            className={[
              'rounded-xl bg-elevated border border-border-subtle flex items-center justify-center mb-3',
              compact ? 'w-8 h-8' : 'w-10 h-10',
            ].join(' ')}
          >
            <Icon
              className={compact ? 'w-4 h-4 text-ink-muted' : 'w-5 h-5 text-ink-muted'}
              strokeWidth={1.6}
            />
          </div>
        )
      )}
      <h3 className="text-[13px] font-medium text-ink-primary">{title}</h3>
      {description && (
        <p className="mt-1 text-xs text-ink-secondary max-w-xs leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
