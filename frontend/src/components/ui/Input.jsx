import React from 'react';
import { X } from 'lucide-react';

export function Input({
  icon: Icon,
  rightSlot,
  onClear,
  value,
  error = false,
  size = 'sm',
  className = '',
  inputClassName = '',
  ...props
}) {
  return (
    <div
      className={[
        'relative flex items-center bg-canvas border rounded-lg transition-colors duration-150',
        size === 'md' ? 'h-9' : 'h-8',
        error
          ? 'border-diff-del/60 focus-within:border-diff-del'
          : 'border-border-default hover:border-[#3e4352] focus-within:border-lavender',
        className,
      ].join(' ')}
    >
      {Icon && (
        <Icon
          className="w-3.5 h-3.5 text-ink-muted ml-2.5 shrink-0 pointer-events-none"
          strokeWidth={1.75}
        />
      )}
      <input
        value={value}
        className={[
          'w-full h-full bg-transparent text-xs text-ink-primary placeholder:text-ink-muted',
          'px-2.5 focus:outline-none',
          Icon ? 'pl-2' : '',
          rightSlot || (onClear && value) ? 'pr-1.5' : '',
          inputClassName,
        ].join(' ')}
        {...props}
      />
      {onClear && value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear input"
          className="mr-1.5 p-0.5 rounded text-ink-muted hover:text-ink-primary hover:bg-elevated transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lavender"
        >
          <X className="w-3 h-3" strokeWidth={1.75} />
        </button>
      )}
      {rightSlot && <div className="pr-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}
