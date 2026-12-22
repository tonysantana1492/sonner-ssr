import type { ReactNode } from 'react';
import type { Flash } from './core.js';
import type { JsonAction } from './json.js';
export type Buttons = (items: JsonAction[], layout?: string, labels?: boolean) => ReactNode;
export function Quick(props: {
  event: Flash;
  quick: object;
  /** The argument is true when the reading time ran out. */
  close: (expired?: boolean) => void;
  simulate?: ((a: JsonAction) => unknown) | undefined;
  preview: boolean;
  renderBody: (buttons: Buttons) => ReactNode;
  renderExpanded: (buttons: Buttons) => ReactNode;
  renderIcon: (icon: JsonAction['icon']) => ReactNode;
}): ReactNode;
export function execute(action: JsonAction, event: Flash): Promise<unknown>;
