import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface StepItem {
  label: string;
  description?: string;
  status: 'complete' | 'current' | 'upcoming';
}

export function StepList({ items }: { items: StepItem[] }) {
  return (
    <ol className="grid gap-3">
      {items.map((item, index) => (
        <li
          key={`${item.label}-${index}`}
          aria-current={item.status === 'current' ? 'step' : undefined}
          className="flex items-center gap-3 rounded-control border border-border px-3 py-3"
        >
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold text-muted-foreground',
              item.status === 'current' && 'bg-primary text-primary-foreground',
              item.status === 'complete' && 'bg-credit-surface text-credit',
            )}
          >
            {item.status === 'complete' ? <Check aria-hidden="true" className="size-4" /> : index + 1}
          </span>
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{item.label}</span>
            {item.description ? (
              <span className="text-xs text-muted-foreground">{item.description}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
