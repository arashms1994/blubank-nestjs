'use client';

import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Drawer } from 'vaul';

import { cn } from '@/lib/utils';

import { Button } from './button';

export function Scrim({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('fixed inset-0 z-40 bg-scrim', className)} />;
}

export interface ActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}

export function ActionSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: ActionSheetProps) {
  return (
    <Drawer.Root direction="bottom" open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <Drawer.Content className="sheet-max-height safe-area-bottom fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md overflow-y-auto rounded-t-sheet bg-background px-5 pt-5 text-foreground outline-none">
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-border" />
          <Drawer.Title className="text-lg font-semibold">{title}</Drawer.Title>
          {description ? (
            <Drawer.Description className="mt-2 text-sm text-muted-foreground">
              {description}
            </Drawer.Description>
          ) : null}
          <div className="mt-5">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'بازگشت',
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <AlertDialog.Content className="dialog-panel fixed top-1/2 z-50 max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-sheet bg-background p-5 text-foreground shadow-lifted">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {description}
          </AlertDialog.Description>
          <div className="mt-6 grid gap-3">
            <AlertDialog.Action asChild>
              <Button onClick={onConfirm}>{confirmLabel}</Button>
            </AlertDialog.Action>
            <AlertDialog.Cancel asChild>
              <Button variant="soft">{cancelLabel}</Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
