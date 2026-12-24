'use client';

import { Headset, PhoneCall } from 'lucide-react';

import { ActionSheet } from './overlays';

export interface SupportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supportLineName: string;
}

export function SupportSheet({ open, onOpenChange, supportLineName }: SupportSheetProps) {
  return (
    <ActionSheet
      description="اگر در ادامهٔ فرایند به راهنمایی نیاز دارید، با ما در تماس باشید."
      open={open}
      title={supportLineName}
      onOpenChange={onOpenChange}
    >
      <div className="grid gap-4 rounded-control bg-muted p-4">
        <div className="flex items-center gap-3 text-sm">
          <Headset aria-hidden="true" className="size-5 text-primary" />
          <span>پاسخ‌گویی هر روز، از ساعت ۸ تا ۲۴</span>
        </div>
        <a className="inline-flex items-center gap-3 text-sm font-semibold text-primary" href="tel:02100000000">
          <PhoneCall aria-hidden="true" className="size-5" />
          <bdi dir="ltr">۰۲۱ ۰۰۰۰ ۰۰۰۰</bdi>
        </a>
      </div>
    </ActionSheet>
  );
}
