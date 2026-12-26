'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Direction } from 'radix-ui';
import { useState } from 'react';

import { EnrollmentApplication } from '@/features/enrollment/enrollment-application';
import { ThemeProvider } from '@/features/theme/theme-provider';

export default function ClientApplication() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <Direction.Provider dir="rtl">
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <EnrollmentApplication />
        </QueryClientProvider>
      </ThemeProvider>
    </Direction.Provider>
  );
}
