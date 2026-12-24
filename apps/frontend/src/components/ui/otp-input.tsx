'use client';

import { useId, useRef } from 'react';

import { cn } from '@/lib/utils';

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  label?: string;
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  label = 'کد یک‌بارمصرف',
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  return (
    <div className="relative" dir="ltr">
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <div
        className="flex justify-center gap-2"
        aria-hidden="true"
        onClick={() => inputRef.current?.focus()}
      >
        {Array.from({ length }, (_, index) => (
          <span
            key={index}
            className={cn(
              'flex h-12 min-w-0 flex-1 items-center justify-center rounded-control bg-muted text-base font-semibold text-foreground transition-colors',
              index === Math.min(value.length, length - 1) && 'ring-1 ring-ring',
              disabled && 'opacity-50',
            )}
          >
            {value[index] ?? ''}
          </span>
        ))}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        aria-label={label}
        autoComplete="one-time-code"
        className="absolute inset-0 size-full cursor-text opacity-0"
        disabled={disabled}
        inputMode="numeric"
        maxLength={length}
        type="text"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value.slice(0, length))}
      />
    </div>
  );
}
