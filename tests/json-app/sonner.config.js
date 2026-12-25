import { defineConfig } from 'sonner-ssr/realtime/server';
export const notifications = defineConfig({ auth: () => ({ userId: 'reader', sessionKey: 'test' }) });
export const { notify } = notifications;
