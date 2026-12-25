'use client';
import { usePathname } from 'next/navigation.js';
import type { ComponentProps } from 'react';
import { JsonHost } from './json-client.js';

// Looks for messages on every page. See next-client.tsx.
export function PageJsonHost(props: ComponentProps<typeof JsonHost>) {
  usePathname();
  return <JsonHost {...props} />;
}
