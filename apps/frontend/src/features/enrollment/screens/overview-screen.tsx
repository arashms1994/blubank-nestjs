'use client';

import { CircleHelp, X } from 'lucide-react';
import { useState } from 'react';

import { brand } from '@/app/public-config';
import { Button, PrimaryButton } from '@/components/ui/button';
import { SupportSheet } from '@/components/ui/support-sheet';
import { Switch } from '@/components/ui/switch';

export function OverviewScreen({
  accepted,
  onAccept,
  onClose,
  onStart,
}: {
  accepted: boolean;
  onAccept: (accepted: boolean) => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const [supportOpen, setSupportOpen] = useState(false);
  return (
    <main className="mx-auto flex min-h-dvh w-full flex-col px-5" style={{ maxWidth: 'var(--app-column-width)' }}>
      <header className="app-header-grid grid min-h-14 items-center gap-2 pt-2">
        <Button aria-label="بستن" className="size-11 text-primary" onClick={onClose} size="fab" variant="quiet">
          <X aria-hidden="true" className="size-6" />
        </Button>
        <span />
        <Button aria-label="راهنما" className="size-11 text-primary" onClick={() => setSupportOpen(true)} size="fab" variant="quiet">
          <CircleHelp aria-hidden="true" className="size-6" />
        </Button>
      </header>
      <section className="pt-2 text-right">
        <h1 className="text-lg font-bold">بازکردن حساب در <span data-brand-text>{brand.shortName}</span></h1>
        <p className="mt-2 text-base text-muted-foreground">تکمیل مراحل زیر، فقط چند دقیقه زمان دارد</p>
        <ol className="overview-timeline mt-2">
          <li>
            <span className="overview-timeline-dot overview-timeline-dot-current" />
            <div>
              <h2 className="text-base font-bold">ساخت حساب کاربری</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                در این مرحله اطلاعات خودتان را وارد می‌کنید و رمز عبور انتخاب می‌کنید.
              </p>
            </div>
          </li>
          <li>
            <span className="overview-timeline-dot" />
            <p className="text-base font-medium text-brand-fill-hover">شناسایی هویت شما</p>
          </li>
          <li>
            <span className="overview-timeline-dot" />
            <p className="text-base font-medium text-brand-fill-hover">بررسی اطلاعات شما توسط <span data-brand-text>{brand.shortName}</span></p>
          </li>
          <li>
            <span className="overview-timeline-dot" />
            <p className="text-base font-medium text-brand-fill-hover">سفارش رایگان <span data-brand-text>{brand.cardProductName}</span></p>
          </li>
        </ol>
      </section>
      <footer className="safe-area-bottom mt-auto pb-5 pt-4">
        <div className="mb-4 flex items-center gap-3">
          <Switch
            aria-label="قوانین و شرایط را خوانده و قبول می‌کنم"
            checked={accepted}
            className="h-5 w-8 p-0.5"
            thumbClassName="size-4 data-[state=checked]:-translate-x-3"
            onCheckedChange={onAccept}
          />
          <p className="text-sm">
            <span className="text-brand-fill underline decoration-1 underline-offset-2">قوانین و شرایط</span>{' '}
            را خوانده و قبول می‌کنم
          </p>
        </div>
        <PrimaryButton className="h-14 w-full text-base" disabled={!accepted} onClick={onStart}>
          شروع می‌کنم
        </PrimaryButton>
      </footer>
      <SupportSheet open={supportOpen} supportLineName={brand.supportLineName} tagline={brand.tagline} onOpenChange={setSupportOpen} />
    </main>
  );
}
