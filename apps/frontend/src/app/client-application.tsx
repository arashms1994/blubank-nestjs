'use client';

import { Direction } from 'radix-ui';

import { ThemeProvider } from '@/features/theme/theme-provider';

import { brand } from './public-config';

export default function ClientApplication() {
  return (
    <Direction.Provider dir="rtl">
      <ThemeProvider>
        <main className="flex min-h-dvh items-center justify-center px-6 text-center">
          <div className="max-w-sm space-y-3">
            <p className="text-sm text-muted-foreground">{brand.tagline}</p>
            <h1 className="text-2xl font-semibold">{brand.appName}</h1>
            <p className="text-sm text-muted-foreground">
              اجزای رابط ابتدا در Storybook آماده می‌شوند.
            </p>
          </div>
        </main>
      </ThemeProvider>
    </Direction.Provider>
  );
}
