'use client';

import { Switch as SwitchPrimitive } from 'radix-ui';
import type { ComponentPropsWithoutRef } from 'react';

import { cn } from '@/lib/utils';

export interface SwitchProps extends ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> {
  label?: string;
  thumbClassName?: string;
}

export function Switch({ label, className, thumbClassName, ...props }: SwitchProps) {
  return (
    <label className="inline-flex items-center gap-3 text-sm">
      {label ? <span>{label}</span> : null}
      <SwitchPrimitive.Root
        className={cn(
          'inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-muted p-1 transition-colors data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      >
        <SwitchPrimitive.Thumb
          className={cn(
            'pointer-events-none block rounded-full bg-background shadow transition-transform',
            thumbClassName ?? 'size-5 data-[state=checked]:translate-x-5',
          )}
        />
      </SwitchPrimitive.Root>
    </label>
  );
}
