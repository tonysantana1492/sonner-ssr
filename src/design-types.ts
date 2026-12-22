export type ActionType =
  | 'link'
  | 'share'
  | 'copy'
  | 'download'
  | 'undo'
  | 'retry'
  | 'accept'
  | 'decline'
  | 'save'
  | 'reply'
  | 'more'
  | 'dismiss'
  | 'custom';
export interface QuickAction {
  type: ActionType;
  label: string;
  icon?: ActionType;
  value?: string;
  color?: string;
  variant?: 'solid' | 'outline' | 'plain' | 'soft';
  confirm?: boolean;
  close?: boolean;
}
export interface QuickSettings {
  id: string;
  actions: QuickAction[];
  layout?: 'inline' | 'bottom' | 'icons' | 'expandable';
  labels?: boolean;
  pause?: boolean;
  startExpanded?: boolean;
  sticky?: boolean;
  progress?: boolean;
  gestures?: boolean;
  vibrate?: boolean;
  avatar?: boolean;
  image?: string;
}
type Placement = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;
export interface Design {
  quick?: QuickSettings;
  preset?:
    | 'default'
    | 'native'
    | 'glass'
    | 'solid'
    | 'minimal'
    | 'outline'
    | 'compact'
    | 'monochrome'
    | 'interactive'
    | 'progress'
    | 'pressjet'
    | 'spotlight';
  position?: Placement | undefined;
  mobile?: Placement | undefined;
  theme?: 'system' | 'light' | 'dark' | undefined;
  grouping?: boolean;
  limit?: number;
  accent?: string;
  radius?: number;
  flat?: boolean;
  border?: boolean;
  /** Light the border once when the notification arrives. */
  glow?: boolean;
  still?: boolean;
  noIcon?: boolean;
}
