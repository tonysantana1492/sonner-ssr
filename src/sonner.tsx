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
import { useEffect, useState } from 'react';
import { toast, Toaster as Renderer, type ToasterProps as BaseProps } from './renderer.js';
import type { RealtimeOption } from './realtime-stream.js';
import { FlashReceiver, type ReceiverProps } from './client.js';
import type { Adapter, Durations, Flash } from './core.js';
export interface ToasterProps extends BaseProps {
  realtime?: RealtimeOption;
}
export function Toaster({ realtime, ...props }: ToasterProps) {
  const url = typeof realtime === 'object' ? realtime.url : undefined;
  const sessionKey = typeof realtime === 'object' ? realtime.sessionKey : undefined;
  const enabled = !!realtime;
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      dispose: (() => void) | undefined;
    const report = (error: unknown) =>
      window.dispatchEvent(new CustomEvent('sonner-ssr:realtime-error', { detail: error }));
    void import('./realtime-connect.js')
      .then(({ connectRealtime }) => {
        if (active) dispose = connectRealtime(url, report, sessionKey, true);
      })
      .catch(report);
    return () => {
      active = false;
      dispose?.();
    };
  }, [enabled, url, sessionKey]);
  return <Renderer {...props} />;
}

export interface SonnerOptions {
  durations?: Durations;
  translate?: (message: string, metadata: Flash['metadata']) => string;
}
export function sonnerAdapter({ durations, translate }: SonnerOptions = {}): Adapter {
  return (event) => {
    const localize = (message: string) => translate?.(message, event.metadata) ?? message;
    const duration = event.duration ?? durations?.[event.type];
    toast[event.type](localize(event.title), {
      id: event.id,
      replace: true,
      ...(event.toasterId && { toasterId: event.toasterId }),
      ...(event.description && { description: localize(event.description) }),
      ...(duration !== undefined && { duration }),
    });
  };
}

export function SonnerReceiver({ durations, translate, ...props }: Omit<ReceiverProps, 'adapter'> & SonnerOptions) {
  return (
    <FlashReceiver
      {...props}
      adapter={sonnerAdapter({ ...(durations && { durations }), ...(translate && { translate }) })}
    />
  );
}

export interface ViewportProps extends ToasterProps {
  closeButtonPosition?: 'left' | 'right';
  mobileBreakpoint?: number;
  mobile?: Pick<ToasterProps, 'position' | 'visibleToasts' | 'expand' | 'richColors' | 'closeButton' | 'duration'>;
}
/** Optional convenience wrapper. The built-in renderer handles display and accessibility. */
export function FlashViewport({ closeButtonPosition, mobileBreakpoint = 600, mobile, style, ...props }: ViewportProps) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!mobile) {
      setCompact(false);
      return;
    }
    const media = window.matchMedia('(max-width: ' + mobileBreakpoint + 'px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [mobileBreakpoint, mobile]);
  return (
    <Toaster
      {...props}
      {...(compact && mobile)}
      closeButtonPosition={closeButtonPosition ?? 'right'}
      {...(style && { style })}
    />
  );
}
