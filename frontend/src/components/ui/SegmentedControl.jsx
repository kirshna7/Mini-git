import React from 'react';

export function SegmentedControl({ options = [], value, onChange, size = 'sm', className = '' }) {
  return (
    <div
      role="tablist"
      className={[
        'inline-flex items-center p-0.5 bg-canvas border border-border-subtle rounded-lg gap-0.5',
        className,
      ].join(' ')}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={[
              'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-150 cursor-pointer select-none',
              size === 'xs' ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs',
              active
                ? 'bg-elevated text-ink-primary border border-border-default/80'
                : 'text-ink-secondary hover:text-ink-primary border border-transparent',
            ].join(' ')}
          >
            {Icon && (
              <Icon
                className={['w-3.5 h-3.5', active ? 'text-lavender' : 'text-ink-muted'].join(' ')}
                strokeWidth={1.75}
              />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
