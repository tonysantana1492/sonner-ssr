'use client';
import { usePathname } from 'next/navigation.js';
import type { ComponentProps } from 'react';
import { SonnerReceiver } from './sonner.js';

// A layout stays mounted between pages. Following the address renders the receiver again, and it looks for messages.
export function PageReceiver(props: ComponentProps<typeof SonnerReceiver>) {
  usePathname();
  return <SonnerReceiver {...props} />;
}
