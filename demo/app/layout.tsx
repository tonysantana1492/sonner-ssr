import { Suspense, type ReactNode } from 'react';
import { FlashViewport } from 'sonner-ssr/sonner';
import { FlashToaster } from 'sonner-ssr/next';
import './style.css';

export const metadata = {
  title: 'Sonner SSR · Playground',
  description: 'Try server notifications across Next.js redirects and form submissions.',
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <strong>
            <span>↗</span> Sonner SSR
          </strong>
          <a href="https://github.com/tonysantana1492/sonner-ssr">GitHub ↗</a>
        </header>
        {children}
        <FlashViewport
          closeButton
          closeButtonPosition="right"
          position="bottom-right"
          richColors
          mobileBreakpoint={740}
          mobile={{ position: 'top-center', visibleToasts: 2 }}
        />
        <Suspense fallback={null}>
          <FlashToaster durations={{ error: 8000, success: 4500 }} dedupeMs={800} />
        </Suspense>
      </body>
    </html>
  );
}
