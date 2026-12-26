'use client';

import { CircleCheck, Eye, EyeOff, KeyRound } from 'lucide-react';
import { type InputHTMLAttributes,useId, useState } from 'react';

import { cn } from '@/lib/utils';

import { Button } from './button';

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
  labelClassName?: string;
}

export function Field({
  label,
  hint,
  error,
  id,
  className,
  containerClassName,
  labelClassName,
  ...props
}: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  return (
    <div className={cn('grid gap-2 text-right', containerClassName)}>
      <label className={cn('text-sm font-medium', labelClassName)} htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className={cn(
          'h-12 w-full rounded-control border border-input bg-background px-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
          error && 'border-destructive focus-visible:ring-destructive/20',
          className,
        )}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface PasswordRule {
  label: string;
  met: boolean;
}

export function PasswordRules({ rules }: { rules: PasswordRule[] }) {
  return (
    <ul className="grid gap-1 text-xs" aria-label="قواعد رمز عبور">
      {rules.map((rule) => (
        <li
          key={rule.label}
          className={rule.met ? 'text-credit' : 'text-muted-foreground'}
          aria-label={`${rule.label}: ${rule.met ? 'تکمیل شده' : 'تکمیل نشده'}`}
        >
          <CircleCheck aria-hidden="true" className="ms-2 inline-block size-4 align-middle" />
          {rule.label}
        </li>
      ))}
    </ul>
  );
}

export interface PasswordFieldProps extends Omit<FieldProps, 'type'> {
  rules?: PasswordRule[];
  defaultVisible?: boolean;
}

export function PasswordField({ rules = [], defaultVisible = false, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(defaultVisible);
  const generatedId = useId();
  const inputId = props.id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = props.error ? errorId : props.hint ? hintId : undefined;
  const {
    label,
    hint,
    error,
    className,
    containerClassName,
    labelClassName,
    ...inputProps
  } = props;

  return (
    <div className={cn('grid gap-3 text-right', containerClassName)}>
      <label className={cn('text-sm font-medium', labelClassName)} htmlFor={inputId}>
        {label}
      </label>
      <div className="relative">
        <input
          {...inputProps}
          id={inputId}
          type={visible ? 'text' : 'password'}
          className={cn(
            'h-14 w-full rounded-control border border-input bg-muted pe-12 ps-12 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground',
            error && 'border-destructive focus-visible:ring-destructive/20',
            className,
          )}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        <Button
          type="button"
          variant="quiet"
          size="fab"
          className="absolute inset-y-0 end-0 size-12 rounded-none"
          aria-label={visible ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
        </Button>
        <KeyRound aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-4 my-auto size-4 text-primary" />
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {rules.length > 0 ? <PasswordRules rules={rules} /> : null}
    </div>
  );
}
