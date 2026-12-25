'use client';
import { usePathname } from 'next/navigation.js';
import type { ComponentProps } from 'react';
import { StudioClient } from './studio-client.js';

// Looks for messages on every page. See next-client.tsx.
export function PageStudio(props: ComponentProps<typeof StudioClient>) {
  usePathname();
  return <StudioClient {...props} />;
}
