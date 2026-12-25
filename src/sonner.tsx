'use client';
export {
  toast,
  useSonner,
  type ToastOptions,
  type ExternalToast,
  type Action,
  type ToastClassnames,
  type ToastT,
  type ToastToDismiss,
} from './renderer.js';
export { Toaster, type ToasterProps } from './renderer.js';
import { Toaster, type ToasterProps } from './renderer.js';
import { FlashReceiver } from './client.js';
import { deliver, type ReceiveOptions } from './delivery.js';
import type { Adapter } from './core.js';

export type SonnerOptions = ReceiveOptions;
export function sonnerAdapter(options: SonnerOptions = {}): Adapter {
  return (event) => deliver(event, options);
}

export const SonnerReceiver = FlashReceiver;

export type ViewportProps = ToasterProps;
/** Optional convenience wrapper. The built-in renderer handles display and accessibility. */
export function FlashViewport({ closeButtonPosition = 'right', ...props }: ViewportProps) {
  return <Toaster {...props} closeButtonPosition={closeButtonPosition} />;
}
