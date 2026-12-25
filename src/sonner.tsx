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
import { FlashReceiver, type ReceiverProps } from './client.js';
import { showPlain, type ReceiveOptions } from './plain.js';
import type { Adapter } from './core.js';

export type SonnerOptions = ReceiveOptions;
export function sonnerAdapter(options: SonnerOptions = {}): Adapter {
  return (event) => showPlain(event, options);
}

export function SonnerReceiver({ durations, translate, ...props }: Omit<ReceiverProps, 'adapter'> & SonnerOptions) {
  return (
    <FlashReceiver
      {...props}
      adapter={sonnerAdapter({ ...(durations && { durations }), ...(translate && { translate }) })}
    />
  );
}

export type ViewportProps = ToasterProps;
/** Optional convenience wrapper. The built-in renderer handles display and accessibility. */
export function FlashViewport({ closeButtonPosition = 'right', ...props }: ViewportProps) {
  return <Toaster {...props} closeButtonPosition={closeButtonPosition} />;
}
