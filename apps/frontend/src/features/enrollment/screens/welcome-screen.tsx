'use client';

import { brand } from '@/app/public-config';
import { Button } from '@/components/ui/button';

export function WelcomeScreen({ onOpenAccount }: { onOpenAccount: () => void }) {
  return (
    <main className="welcome-screen relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 text-on-fill">
      <div className="safe-area-bottom absolute inset-x-5 bottom-0 mx-auto flex max-w-md flex-row-reverse gap-3 py-5">
        <Button className="h-12 flex-1 border-2 border-white/70 bg-transparent text-white" onClick={onOpenAccount} size="md" variant="outline">
          حساب <span data-brand-text>{brand.shortName}</span> دارم
        </Button>
        <Button className="h-12 flex-1 bg-white text-brand-fill hover:bg-white/90" onClick={onOpenAccount} size="md">
          باز کردن حساب
        </Button>
      </div>
    </main>
  );
}
