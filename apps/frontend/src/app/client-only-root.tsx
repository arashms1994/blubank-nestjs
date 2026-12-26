'use client';

import dynamic from 'next/dynamic';

const ClientApplication = dynamic(() => import('./client-application'), {
  ssr: false,
  loading: () => null,
});

export function ClientOnlyRoot() {
  return (
    <div className="app-shell">
      <ClientApplication />
    </div>
  );
}
