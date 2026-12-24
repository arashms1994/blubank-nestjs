import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export function Separator({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-orientation="horizontal"
      className={cn('h-px w-full bg-border', className)}
      role="separator"
      {...props}
    />
  );
}

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-control bg-muted', className)}
      {...props}
    />
  );
}
