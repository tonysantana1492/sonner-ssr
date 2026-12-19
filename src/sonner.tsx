'use client';
import { useEffect, useState, type CSSProperties } from 'react';
import { toast, Toaster, type ToasterProps } from 'sonner';
import { FlashReceiver, type ReceiverProps } from './client.js';
import type { Adapter, Durations, Flash } from './core.js';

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
/** Optional convenience wrapper. Sonner still owns all rendering and accessibility. */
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
  const right = closeButtonPosition === 'right';
  const placement = closeButtonPosition
    ? {
        '--toast-close-button-start': right ? 'unset' : '0',
        '--toast-close-button-end': right ? '0' : 'unset',
        '--toast-close-button-transform': 'translate(' + (right ? '35%' : '-35%') + ', -35%)',
      }
    : {};
  return <Toaster {...props} {...(compact && mobile)} style={{ ...placement, ...style } as CSSProperties} />;
}
