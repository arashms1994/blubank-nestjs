'use client';

import { Moon, Sun } from 'lucide-react';

import { useTheme } from '@/features/theme/theme-provider';

import { Button } from './button';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
  return (
    <Button
      aria-label={nextTheme === 'dark' ? 'رفتن به حالت تیره' : 'رفتن به حالت روشن'}
      size="fab"
      variant="quiet"
      onClick={() => setTheme(nextTheme)}
    >
      {resolvedTheme === 'dark' ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
    </Button>
  );
}
