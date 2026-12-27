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
  icon?: ActionType | undefined;
  value?: string | undefined;
  color?: string | undefined;
  variant?: 'solid' | 'outline' | 'plain' | 'soft' | undefined;
  confirm?: boolean | undefined;
  close?: boolean | undefined;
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
  quick?: QuickSettings | undefined;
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
  grouping?: boolean | undefined;
  limit?: number | undefined;
  accent?: string | undefined;
  radius?: number | undefined;
  flat?: boolean | undefined;
  border?: boolean | undefined;
  /** Light runs round the card once as it arrives. */
  glow?: boolean | undefined;
  still?: boolean | undefined;
  noIcon?: boolean | undefined;
}
