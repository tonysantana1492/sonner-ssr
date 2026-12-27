import {
  FlashReceiver,
  NotificationCenter,
  NotificationInbox,
  Toaster,
  createFlash,
  createQueue,
  inboxChannel,
  useFlash,
  toast as browserToast,
  type FlashKind,
  type ToasterProps,
} from 'sonner-ssr';
import { createServer, toast, type SendOptions, type ServerOptions } from 'sonner-ssr/server';
void ({ ttl: 60, templates: {} } satisfies ServerOptions);
void ({ redirect: '/' } satisfies SendOptions);
import { createNotifier } from 'sonner-ssr/channels';
import type { Block } from 'sonner-ssr/json';
const state = createFlash('success', 'profile.saved', { metadata: { locale: 'fr', count: 3 } });
export function useExample() {
  useFlash(state, { translate: (message) => message });
  useFlash(createFlash('info', 'Sent'));
  useFlash(null, { dedupeMs: 800, adapter: (event) => console.log(event.title) });
  void FlashReceiver({});
  void FlashReceiver({ durations: { error: 8000 }, secure: false });
}
void NotificationCenter({ storageKey: 'reader', appearance: { preset: 'glass' }, limit: 20 });
const queue = createQueue({ scope: 'reader', persist: true, deliver: (card) => console.log(card.content) });
void queue.send({ type: 'info', title: 'Two orders' }, { group: 'orders', critical: true });
void createNotifier({ inbox: inboxChannel });
void NotificationInbox({ scope: 'reader' });
// @ts-expect-error appearance replaces it
void NotificationCenter({ design: {} });
void toast.success('Saved', { toasterId: 'editor', redirect: '/profile' });
void toast.send({ type: 'success', title: 'Sent' }, { redirect: '/orders' });
void toast.template('release', { name: 'Ada' }, { redirect: '/' });
void createServer({ templates: {}, scope: 'tenant' }).toast.send({ type: 'info', title: 'Sent' });
// @ts-expect-error toast.success(title, { redirect }) does it
void toast.redirect;
// @ts-expect-error functions cannot be transported
createFlash('info', 'oops', { metadata: { run: () => null } });
// @ts-expect-error HTML and arbitrary JSX are unsupported
void toast.info({ title: 'bad' });
const toasterProps: ToasterProps = {
  appearance: { preset: 'glass', accent: '#0ea5e9' },
  realtime: true,
  mobileBreakpoint: 740,
};
void Toaster(toasterProps);
void ({ kind: 'icon', url: '/logo.svg', alt: 'Logo' } satisfies Block);
// @ts-expect-error the icons of the package have no text of their own
void ({ kind: 'icon', name: 'success', alt: 'Done' } satisfies Block);
const flashKind: FlashKind = 'warning';
void createFlash(flashKind, 'Low stock');
void browserToast.loading('Saving');
void browserToast.send({ type: 'info', title: 'New version available' });
void browserToast.send({ type: 'success', title: 'Ready', id: 'export-7' }, { onClose: () => undefined });
void browserToast.promise(Promise.resolve({ name: 'Ada' }), {
  loading: 'Saving',
  success: (saved) => saved.name,
  error: (error) => error.message,
});
void browserToast.promise(Promise.resolve(1), { error: (error: Error) => error.message });
void browserToast('Deleted', { cancel: { label: 'Close' } });
void browserToast.dismiss(null);
// @ts-expect-error an unknown type of card
void browserToast.send({ type: 'unknown', title: 'Order' });
// @ts-expect-error an unknown preset
void Toaster({ appearance: { preset: 'unknown' } });
// @ts-expect-error invalid kind
createFlash('pending', 'Loading');

import { createRealtime, defineConfig, type RealtimeBroker } from 'sonner-ssr/realtime';
const notifications = createRealtime();
void notifications.send('tenant:user', { type: 'success', title: 'Ready' });
void Toaster({ realtime: { url: '/api/notifications', sessionKey: 'public-version' } });
const broker: RealtimeBroker = {
  publish() {},
  subscribe() {
    return () => {};
  },
};
void createRealtime(broker).routes({ authorize: () => null });
// @ts-expect-error invalid notification type
void notifications.send('tenant:user', { type: 'unknown', title: 'Ready' });
import { FlashReceiver as NextReceiver, Toaster as NextToaster } from 'sonner-ssr/next';
const system = defineConfig({
  auth: () => ({ userId: '1', tenantId: 't', sessionKey: 'non-secret' }),
  organization: async () => [{ userId: '1', tenantId: 't' }],
});
const { notify } = system;
void system.notify.organization('t').warning('Maintenance');
void notify('1')
  .loading('Preparing')
  .then((job) => job.progress(35));
void NextToaster({ realtime: true, richColors: true });
void NextToaster({
  appearance: { preset: 'glass' },
  templates: {},
  durations: { error: 8000 },
  realtime: true,
  mobile: { position: 'top-center' },
  mobileBreakpoint: 740,
  scope: 'tenant',
});
void NextReceiver({ templates: {}, durations: { error: 8000 }, dedupeMs: 800 });
// @ts-expect-error durations={{ error: 8000 }} replaces it
void NextToaster({ defaults: { error: { duration: 8000 } } });
// @ts-expect-error its props belong to the Toaster
void NextToaster({ viewport: { position: 'top-center' } });
// @ts-expect-error tenants must be paired with a user
void notify({ tenantId: 't' });

import { createDelivery, ses, sns } from 'sonner-ssr/channels';
const clients = { async sendEmail() {}, async publish() {} };
const configured = defineConfig({
  auth: () => '1',
  delivery: createDelivery({
    defaults: ['realtime', 'email'],
    resolve: (user) => ({
      email: ses(clients, 'from@example.org', 'to@example.org'),
      sms: user === '1' ? sns(clients, { phoneNumber: '+12025550123' }) : null,
    }),
  }),
});
void configured.notify('1').via('realtime', 'email', 'sms').success('Sent');
void configured.notify.group('team').via('sns').loading('Working');
// @ts-expect-error an explicit channel selection must not be empty
void configured.notify('1').via();
// @ts-expect-error unsupported channel name
void configured.notify('1').via('typo');
// @ts-expect-error a publish request must have exactly one destination
void sns(clients, { phoneNumber: '+12025550123', topicArn: 'topic' });

// What a toast says by itself is no option for all of them.
export const every: ToasterProps['toastOptions'] = { closeButton: true, duration: 6000, unstyled: true };
// @ts-expect-error an id belongs to one toast
export const single: ToasterProps['toastOptions'] = { id: 'one' };

// A project with exactOptionalPropertyTypes can pass on what it may not have.
declare const maybe: string | undefined;
browserToast('Saved', { description: maybe, id: maybe, onDismiss: undefined, action: undefined });
void browserToast.send({ type: 'info', title: 'Sent', description: maybe, icon: maybe, actions: undefined });
void Toaster({ id: maybe, labels: maybe ? { Clear: maybe } : undefined, realtime: undefined });
void Toaster({ labels: { 'Expand notification': 'Abrir' } });
// @ts-expect-error a text that the library does not write
void Toaster({ labels: { Open: 'Abrir' } });
// @ts-expect-error a link needs its address
void browserToast.send({ type: 'info', title: 'Sent', actions: [{ type: 'link', label: 'Open' }] });
// @ts-expect-error and only a link, share or download has one
void browserToast.send({ type: 'info', title: 'Sent', actions: [{ type: 'retry', label: 'Retry', url: '/' }] });
void browserToast.send({ type: 'info', title: 'Sent', actions: [{ type: 'link', label: 'Open', url: '/orders' }] });
