import { defineConfig } from 'sonner-ssr/realtime';
export const notifications = defineConfig({ auth: () => ({ userId: 'reader', sessionKey: 'test' }) });
export const { notify } = notifications;
