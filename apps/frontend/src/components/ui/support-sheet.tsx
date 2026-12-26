'use client';

import { MessageCircleQuestion, MessagesSquare, PhoneCall } from 'lucide-react';

import { ActionSheet } from './overlays';

export interface SupportSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supportLineName: string;
  tagline: string;
}

export function SupportSheet({ open, onOpenChange, supportLineName, tagline }: SupportSheetProps) {
  return (
    <ActionSheet
      childrenClassName="mt-0"
      contentClassName="bottom-2 inset-x-2 mx-0 w-auto max-w-none overflow-visible rounded-none bg-transparent px-0 pt-0"
      description={<span className="block text-center text-brand-fill">{tagline}</span>}
      open={open}
      safeAreaBottom={false}
      showHandle={false}
      title={<span className="block text-center text-xl font-bold text-foreground" data-brand-wordmark><span data-brand-text>{supportLineName}</span></span>}
      titleClassName="rounded-t-sheet bg-background px-4 pt-4 text-xl"
      descriptionClassName="mt-0 border-b border-border bg-background px-4 pb-1 pt-1 text-center text-xl"
      onOpenChange={onOpenChange}
    >
      <div className="grid gap-2">
        <div className="grid divide-y divide-border overflow-hidden rounded-b-sheet bg-background">
          <div className="flex h-14 items-center gap-4 px-5 text-base">
            <MessageCircleQuestion aria-hidden="true" className="size-5 text-brand-fill" />
            <span>سوالات متداول</span>
          </div>
          <div className="flex h-14 items-center gap-4 px-5 text-base">
            <MessagesSquare aria-hidden="true" className="size-5 text-brand-fill" />
            <span>گفتگو</span>
          </div>
          <div className="flex h-14 items-center gap-4 px-5 text-base">
            <PhoneCall aria-hidden="true" className="size-5 text-brand-fill" />
            <span>تماس</span>
          </div>
        </div>
        <button className="h-14 w-full rounded-sheet bg-background text-base font-semibold text-brand-fill" type="button" onClick={() => onOpenChange(false)}>
          انصراف
        </button>
      </div>
    </ActionSheet>
  );
}
