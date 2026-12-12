import { useRef, type KeyboardEvent } from 'react';
import clsx from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** Used to build ids: tab `${idPrefix}-tab-${id}`, panel `${idPrefix}-panel-${id}` */
  idPrefix?: string;
  ariaLabel?: string;
  className?: string;
}

export function Tabs({ tabs, value, onChange, idPrefix = 'tabs', ariaLabel, className }: TabsProps) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    let next = -1;
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      const t = tabs[next];
      onChange(t.id);
      refs.current[t.id]?.focus();
    }
  };

  return (
    <div role="tablist" aria-label={ariaLabel} className={clsx('flex gap-6 overflow-x-auto border-b border-muted-border', className)}>
      {tabs.map((t, i) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={clsx(
              '-mb-px whitespace-nowrap border-b-2 py-3 text-sm transition-colors',
              selected ? 'border-navy font-medium text-navy' : 'border-transparent text-muted hover:text-navy',
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 text-xs text-muted">({t.count})</span>}
          </button>
        );
      })}
    </div>
  );
}
