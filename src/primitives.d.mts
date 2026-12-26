import type { Design, ActionType } from './design-types.js';
import type { JsonAction } from './json.js';
import type { Flash, Kind } from './core.js';
export const paths: Record<ActionType, string>;
export const symbols: Record<ActionType, string>;
export const shapes: Record<Kind, [string, string, number]>;
export function execute(action: JsonAction, event: Flash): Promise<string | undefined>;
export function designStyle(d: Design): Record<string, string>;
export function tall(card: HTMLElement, set: (tall: boolean) => void, gap?: number): () => void;
