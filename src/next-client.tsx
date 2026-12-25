'use client';
import { usePathname } from 'next/navigation.js';
import { useReceiver, type ReceiverProps } from './client.js';

// A layout stays mounted between pages. Following the address renders the receiver again, and it looks for messages.
export function PageReceiver(props: ReceiverProps) {
  usePathname();
  useReceiver(props);
  return null;
}
