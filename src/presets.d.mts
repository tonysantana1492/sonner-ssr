import type { Adapter } from './core.js';
import type { ViewportProps } from './sonner.js';
import type { Design } from './studio.js';
export function viewport(d: Design): ViewportProps;
export function createPresetAdapter(
  name: string,
  opts: { design: Design; onAction?: (action: string) => void },
): Adapter;
export function statusIcon(type:string):import('react').ReactNode;
export function designStyle(d:Design):import('react').CSSProperties;
