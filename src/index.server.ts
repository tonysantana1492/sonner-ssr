// What server code gets from 'sonner-ssr'. The types are those of the browser entry, so they cannot warn anybody. These
// messages do. Never re-export another client component here: webpack would add it to the first download of every page
// whose layout imports the Toaster from this entry.
export { Toaster } from './renderer.js';
export { createFlash } from './flash.js';

const refuse = (message: string) => (): never => {
  throw Error(message);
};
const needsClient = (name: string, use = 'calls') =>
  refuse(`${name} needs a Client Component. Add 'use client' to the file that ${use} it.`);

const send = refuse("toast from 'sonner-ssr' runs in the browser. In server code import it from 'sonner-ssr/server'.");
/** Reading a method is harmless. Calling it, or toast itself, explains the mistake. */
export const toast = new Proxy(send, {
  get: (_, name) => (typeof name === 'string' && name !== 'then' ? send : undefined),
});
export const FlashReceiver = refuse(
  "FlashReceiver from 'sonner-ssr' needs a Client Component. In server code import it from 'sonner-ssr/next'.",
);
export const LiveNotifications = needsClient('LiveNotifications', 'renders');
export const NotificationCenter = needsClient('NotificationCenter', 'renders');
export const NotificationInbox = needsClient('NotificationInbox', 'renders');
export const connectLive = needsClient('connectLive');
export const connectSocket = needsClient('connectSocket');
export const createQueue = needsClient('createQueue');
export const disconnectRealtime = needsClient('disconnectRealtime');
export const inboxChannel = needsClient('inboxChannel');
export const registerActions = needsClient('registerActions');
export const useFlash = needsClient('useFlash');
export const useSonner = needsClient('useSonner');
