import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:bg-disabled disabled:text-on-fill disabled:opacity-100',
  {
    variants: {
      variant: {
        solid: 'bg-brand-fill text-on-fill hover:bg-brand-fill-hover',
        soft: 'bg-accent text-accent-foreground hover:bg-accent/80',
        outline: 'border border-border bg-background text-foreground hover:bg-muted',
        quiet: 'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
        danger: 'bg-destructive text-on-fill hover:opacity-90',
      },
      size: {
        lg: 'h-14 px-6 text-base',
        md: 'h-12 px-5 text-sm',
        sm: 'h-11 px-4 text-sm',
        fab: 'size-12 p-0 text-sm',
      },
    },
    defaultVariants: {
      variant: 'solid',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function PrimaryButton(props: Omit<ButtonProps, 'variant'>) {
  return <Button variant="solid" {...props} />;
}

export function NextButton({ children = 'ادامه', ...props }: Omit<ButtonProps, 'variant'>) {
  return (
    <Button variant="solid" {...props}>
      {children}
      <ArrowLeft aria-hidden="true" className="size-4" />
    </Button>
  );
}
