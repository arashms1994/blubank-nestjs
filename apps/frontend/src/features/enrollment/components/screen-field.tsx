'use client';

import type { ComponentType } from 'react';

import { Field, type FieldProps } from '@/components/ui/field';

type LeadingIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;

export function ScreenField({
  icon: Icon,
  label,
  labelClassName,
  error,
  className,
  ...props
}: FieldProps & { icon?: LeadingIcon }) {
  const iconPositionClass = labelClassName?.split(' ').includes('sr-only')
    ? 'field-leading-icon-hidden-label'
    : 'field-leading-icon';
  return (
    <div className="relative">
      {Icon ? <Icon aria-hidden={true} className={`${iconPositionClass} absolute end-4 z-10 size-6 text-primary`} /> : null}
      <Field
        {...props}
        className={`h-14 bg-muted text-base ${error ? '' : 'border-primary'} ${Icon ? 'pe-14' : ''} ${className ?? ''}`}
        containerClassName="grid gap-2"
        error={error}
        label={label}
        labelClassName={labelClassName ?? 'text-base font-semibold'}
      />
    </div>
  );
}
