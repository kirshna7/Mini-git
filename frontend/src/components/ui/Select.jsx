import React from 'react';
import { ChevronDown } from 'lucide-react';

export function Select({ options = [], value, onChange, size = 'sm', className = '', ...props }) {
  return (
    <div className={['relative inline-flex items-center', className].join(' ')}>
      <select
        value={value}
        onChange={onChange}
        className={[
          'appearance-none w-full bg-elevated hover:bg-subtle text-ink-primary text-xs font-medium',
          'border border-border-default hover:border-[#3e4352] rounded-md pl-2.5 pr-7',
          size === 'md' ? 'h-9' : 'h-8',
          'transition-colors duration-150 cursor-pointer',
          'focus:outline-none focus-visible:ring-1 focus-visible:ring-lavender focus:border-lavender',
        ].join(' ')}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-surface text-ink-primary">
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="w-3.5 h-3.5 text-ink-muted absolute right-2 pointer-events-none"
        strokeWidth={1.75}
      />
    </div>
  );
}
