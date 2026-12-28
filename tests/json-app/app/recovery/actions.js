'use server';

import { createFlash } from 'sonner-ssr';
import { notifications } from '../../sonner.config';

// Force a clock tie without mocking the clock in either process.
export async function submit(previous, form) {
  const saved = !!String(form.get('name') ?? '').trim();
  const result = createFlash(saved ? 'success' : 'error', saved ? 'Profile saved' : 'Name required', {
    id: 'profile',
    duration: 60000,
  });
  if (previous) {
    result.issuedAt = previous.issuedAt;
    result.expiresAt = previous.expiresAt;
  }
  return result;
}

export async function publish(step) {
  const send = (seq, sentAt, title, done = false, id = 'report') =>
    notifications.publish('reader', {
      id, seq, sentAt, done, state: done ? 'finished' : 'working',
      notification: title
        ? { version: 1, type: 'info', behavior: { sticky: true }, content: [{ kind: 'title', text: title }] }
        : null,
    });
  switch (step) {
    case 'First run':
      return send(5, 1000, 'First result', true);
    case 'Restart':
      return send(1, 2000, 'Export restarted');
    case 'Late events':
      await send(6, 1100, 'Obsolete result', true);
      await send(7, 1200, null, true);
      return send(1, 2100, 'Late events delivered', true, 'late-fence');
    case 'Burst':
      for (let i = 0; i < 300; i++) await send(1, 2100, null, true, 'done-' + i);
      await send(8, 1300, 'Obsolete after burst', true);
      return send(1, 2200, 'Burst delivered', true, 'burst-fence');
    case 'Finish':
      return send(2, 2300, 'Export completed', true);
    default:
      throw Error('Unknown operation');
  }
}
