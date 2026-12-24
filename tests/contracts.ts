import { createFlash } from 'sonner-ssr';
import { toast } from 'sonner-ssr/server';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { FlashToaster } from 'sonner-ssr/next';
import { useFlash } from 'sonner-ssr/client';
const state = createFlash('success', 'profile.saved', { metadata: { locale: 'fr', count: 3 } });
export function useExample() {
  useFlash(state, sonnerAdapter({ translate: (key) => key }));
}
void FlashToaster({ durations: { warning: 5000 } });
void toast.success('Saved', { toasterId: 'editor' });
// @ts-expect-error functions cannot be transported
createFlash('info', 'oops', { metadata: { run: () => null } });
// @ts-expect-error HTML and arbitrary JSX are unsupported
void toast.info({ title: 'bad' });
// @ts-expect-error invalid kind
createFlash('pending', 'Loading');

import { notifications, createRealtime, type RealtimeBroker } from 'sonner-ssr/realtime/server';
import { RealtimeToaster } from 'sonner-ssr/realtime/client';
import { Toaster as JsonToaster } from 'sonner-ssr/json/next';
void notifications.send('tenant:user', { type: 'success', title: 'Ready' });
void JsonToaster({ realtime: { sessionKey: 'opaque-session-version' } });
void RealtimeToaster({ url: '/api/notifications' });
const broker: RealtimeBroker = {
  publish() {},
  subscribe() {
    return () => {};
  },
};
void createRealtime(broker).routes({ authorize: () => null });
// @ts-expect-error invalid notification type
void notifications.send('tenant:user', { type: 'unknown', title: 'Ready' });
import { Toaster as NextToaster } from 'sonner-ssr/next';
import { Toaster as ReactToaster } from 'sonner-ssr/sonner';
import { defineConfig } from 'sonner-ssr/realtime/server';
import { notify } from 'sonner-ssr/server';
const system = defineConfig({
  auth: () => ({ userId: '1', tenantId: 't', sessionKey: 'non-secret' }),
  organization: async () => [{ userId: '1', tenantId: 't' }],
});
void system.notify.organization('t').warning('Maintenance');
void notify('1')
  .loading('Preparing')
  .then((job) => job.progress(35));
void NextToaster({ realtime: true, richColors: true });
void ReactToaster({ realtime: { sessionKey: 'public-version' } });
// @ts-expect-error tenants must be paired with a user
void notify({ tenantId: 't' });
