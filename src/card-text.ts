// Validate with the same schema even if the rich renderer fails to download.
// Loading this separately keeps the schema out of the initial toast bundle.
import { type NotificationJSON, notificationDescription, notificationTitle } from './json.js';
import type { send } from './toast-store.js';

export { composeNotification } from './json.js';
export function sendCard(
  doc: NotificationJSON,
  options: { onClose?: () => void } | undefined,
  id: string | number,
  publish: typeof send,
) {
  const behavior = doc.behavior;
  return publish(doc.type)(notificationTitle(doc), {
    id,
    replace: true,
    description: notificationDescription(doc),
    duration: behavior?.sticky ? Infinity : behavior?.duration,
    closeButton: behavior?.closeButton,
    haptics: behavior?.vibrate,
    card: behavior?.gestures === false ? 'still' : undefined,
    onDismiss: options?.onClose,
  });
}
