import './globals.css';

import type { Metadata, Viewport } from 'next';

import { ClientOnlyRoot } from './client-only-root';
import { brand } from './public-config';

export const metadata: Metadata = {
  title: brand.appName,
  description: brand.tagline,
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1b2028' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {children}
        <ClientOnlyRoot />
      </body>
    </html>
  );
}
