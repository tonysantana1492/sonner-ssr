'use client';
import type { RealtimeProps } from './realtime-stream.js';
import { useRealtime } from './use-realtime.js';
export function RealtimeNotifications(props: RealtimeProps) {
  useRealtime(props);
  return null;
}
