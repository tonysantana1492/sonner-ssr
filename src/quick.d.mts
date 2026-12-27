import type { ReactNode } from 'react';
import type { Flash } from './core.js';
import type { JsonAction } from './json.js';
import type { Labels } from './labels.js';
export type Buttons = (items: JsonAction[], layout?: string, labels?: boolean) => ReactNode;
export function Quick(props: {
  event: Flash;
  /** Names one run of the card. The same name goes on where it was. */
  instance?: string | undefined;
  round?: unknown;
  quick: object;
  labels?: Labels | undefined;
  /** The argument is true when the reading time ran out. */
  close: (expired?: boolean) => void;
  simulate?: ((a: JsonAction) => unknown) | undefined;
  preview: boolean;
  renderBody: (buttons: Buttons) => ReactNode;
  renderExpanded: (buttons: Buttons) => ReactNode;
  renderIcon: (icon: JsonAction['icon']) => ReactNode;
}): ReactNode;
export function execute(action: JsonAction, event: Flash): Promise<unknown>;
export function statusIcon(type: string): ReactNode;
