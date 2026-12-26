'use client';

import { CircleHelp } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { brand } from '@/app/public-config';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { SupportSheet } from '@/components/ui/support-sheet';

export function BrandWordmark() {
  return (
    <span data-brand-wordmark className="font-semibold tracking-tight">
      <span data-brand-text>{brand.appName}</span>
    </span>
  );
}

export function EnrollmentLayout({
  title,
  children,
  footer,
  footerClassName,
  onBack,
  supportOpen: initialSupportOpen = false,
  contentClassName = 'flex-1 pt-2',
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  footerClassName?: string;
  onBack: () => void;
  supportOpen?: boolean;
  contentClassName?: string;
}) {
  const [supportOpen, setSupportOpen] = useState(initialSupportOpen);
  return (
    <div className="mx-auto flex min-h-dvh w-full flex-col px-5" style={{ maxWidth: 'var(--app-column-width)' }}>
      <header className="app-header-grid grid min-h-14 shrink-0 items-center gap-2 pt-2">
        <Button aria-label="بازگشت" className="size-11 text-primary" onClick={onBack} size="fab" variant="quiet">
          <Icon className="size-6" name="back" />
        </Button>
        <h1 className="text-center text-base font-semibold">{title}</h1>
        <Button aria-label="پشتیبانی" className="size-11 text-primary" onClick={() => setSupportOpen(true)} size="fab" variant="quiet">
          <CircleHelp aria-hidden="true" className="size-6" />
        </Button>
      </header>
      <main className={contentClassName}>{children}</main>
      {footer ? <footer className={`safe-area-bottom mt-auto flex w-full justify-end py-5 ${footerClassName ?? ''}`}>{footer}</footer> : null}
      <SupportSheet open={supportOpen} supportLineName={brand.supportLineName} tagline={brand.tagline} onOpenChange={setSupportOpen} />
    </div>
  );
}

export function RoundNextButton({
  disabled = false,
  loading = false,
  onClick,
  label = 'ادامه',
}: {
  disabled?: boolean;
  loading?: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button
      aria-label={label}
      className="size-14 rounded-full disabled:bg-disabled disabled:opacity-100"
      disabled={disabled || loading}
      loading={loading}
      onClick={onClick}
      size="fab"
      variant="solid"
    >
      {!loading ? <Icon className="size-6" name="next" /> : null}
    </Button>
  );
}
