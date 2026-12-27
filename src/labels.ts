/** What the library writes by itself, in English. */
export type Label =
  // Toasts and cards.
  | 'Close toast'
  | 'Expand notification'
  | 'Collapse notification'
  | 'Dismiss notification'
  | 'Progress'
  | 'Details'
  | 'Action unavailable'
  | 'Action not connected'
  | 'Link copied'
  | 'Copying needs HTTPS'
  | 'Enter an HTTP or HTTPS address'
  // NotificationCenter and NotificationInbox.
  | 'Notifications'
  | 'Filter notifications'
  | 'Mark all read'
  | 'Clear'
  | 'all'
  | 'unread'
  | 'success'
  | 'info'
  | 'warning'
  | 'error'
  | 'All'
  | 'Unread'
  | 'Active'
  | 'In progress'
  | 'Search notifications'
  | 'No matches'
  | 'No notifications yet'
  | 'Mark read'
  | 'Mark unread'
  // Tasks of an agent.
  | 'Connecting…'
  | 'Select…'
  | 'stars'
  | 'Hide'
  | 'Hide task'
  | 'Show hidden tasks'
  | 'Unable to continue. Check your response or reconnect.';
/** Your words for the texts of the library. The key is the English text, and what you leave out stays in English. */
export type Labels = { [Text in Label]?: string };
/** Errors of an action pass through here too, so any other text comes back as it is. */
export const say = (labels: Labels | undefined, text: string) => labels?.[text as Label] ?? text;
