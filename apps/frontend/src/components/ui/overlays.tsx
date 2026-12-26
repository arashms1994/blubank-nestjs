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
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  showHandle?: boolean;
  safeAreaBottom?: boolean;
  contentClassName?: string;
  titleClassName?: string;
  descriptionClassName?: string;
  childrenClassName?: string;
}

export function ActionSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  showHandle = true,
  safeAreaBottom = true,
  contentClassName,
  titleClassName,
  descriptionClassName,
  childrenClassName,
}: ActionSheetProps) {
  return (
    <Drawer.Root direction="bottom" open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-scrim backdrop-blur-xs" />
        <Drawer.Content
          className={cn(
            'sheet-max-height fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md overflow-y-auto rounded-t-sheet bg-background px-5 pt-5 text-foreground outline-none',
            safeAreaBottom && 'safe-area-bottom',
            contentClassName,
          )}
        >
          {showHandle ? <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-border" /> : null}
          <Drawer.Title className={cn('text-lg font-semibold', titleClassName)}>{title}</Drawer.Title>
          {description ? (
            <Drawer.Description className={cn('mt-2 text-sm text-muted-foreground', descriptionClassName)}>
              {description}
            </Drawer.Description>
          ) : null}
          <div className={cn('mt-5', childrenClassName)}>{children}</div>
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
  icon?: ReactNode;
  checklist?: string[];
  centeredHeading?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'بازگشت',
  onConfirm,
  icon,
  checklist,
  centeredHeading = false,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-scrim backdrop-blur-xs" />
        <AlertDialog.Content className="dialog-panel fixed top-1/2 z-50 max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-sheet bg-background p-5 text-foreground shadow-lifted">
          {icon ? <div className="mx-auto mb-5 flex size-11 items-center justify-center rounded-full bg-brand-fill text-on-fill">{icon}</div> : null}
          <AlertDialog.Title className={cn('text-lg font-semibold', centeredHeading && 'text-center')}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={cn('mt-3 text-sm leading-relaxed text-muted-foreground', centeredHeading && 'text-center')}>
            {description}
          </AlertDialog.Description>
          {checklist?.length ? (
            <ul className="mt-4 grid gap-3 text-sm text-muted-foreground">
              {checklist.map((item) => (
                <li className="flex items-center gap-2" key={item}>
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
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
