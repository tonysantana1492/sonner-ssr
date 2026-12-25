'use client';
// Do not import client.ts here. The receiver would reach the first download of every application.
import { useLayoutEffect } from 'react';
import { loadCards, setDefaults, type Appearance } from './card-loader.js';
import { Toaster as Renderer, useMedia, type ToasterProps as BaseProps } from './renderer.js';
import type { RealtimeOption } from './realtime-stream.js';
import { useRealtime } from './use-realtime.js';
export type { Appearance };
export interface ToasterProps extends BaseProps {
  /** Show the realtime messages of the person who signed in. */
  realtime?: RealtimeOption;
  /** The default design for messages of the server and for cards that bring none. */
  appearance?: Appearance;
  /** What changes on a narrow screen. */
  mobile?: Pick<BaseProps, 'position' | 'visibleToasts' | 'expand' | 'richColors' | 'closeButton' | 'duration'>;
  /** In pixels. 600 by default. */
  mobileBreakpoint?: number;
}
export function Toaster({ realtime, appearance, mobile, mobileBreakpoint = 600, ...rest }: ToasterProps) {
  const compact = useMedia(!!mobile && '(max-width: ' + mobileBreakpoint + 'px)');
  const props = { ...rest, ...(compact && mobile) };
  const { id, durations, duration } = props;
  // A receiver of the same commit runs after this and finds them.
  useLayoutEffect(() => {
    if (appearance) loadCards().catch(() => {});
    return setDefaults(id, { appearance, durations, duration });
  }, [id, appearance, durations, duration]);
  useRealtime(realtime, true);
  return <Renderer {...props} />;
}
