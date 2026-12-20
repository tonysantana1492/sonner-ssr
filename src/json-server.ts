import { createServer, type Config } from './server.js';
import {
  composeNotification,
  type parseNotification,
  encodeNotification,
  resolveTemplate,
  notificationTitle,
  type Variables,
  type Templates,
} from './json.js';
type Settings = { redirect?: string };
export function createJsonServer({ templates = {}, ...config }: Partial<Config> & { templates?: Templates } = {}) {
  const server = createServer(config);
  async function write(doc: ReturnType<typeof parseNotification>, data: unknown, settings: Settings) {
    const duration = doc.behavior?.duration;
    const metadata = encodeNotification(data);
    try {
      return await server.toast[doc.type](notificationTitle(doc), {
        ...settings,
        ...(duration && { duration }),
        metadata,
      });
    } catch (error) {
      if (error instanceof RangeError && error.message === 'Flash payload too large')
        throw new RangeError('Notification exceeds 2300 bytes. Use toast.template() with smaller variables.');
      throw error;
    }
  }
  return {
    ...server,
    toast: {
      ...server.toast,
      async send(input: unknown, settings: Settings = {}) {
        const doc = composeNotification(input);
        return write(doc, doc, settings);
      },
      async template(name: string, variables: Variables = {}, settings: Settings = {}) {
        return write(resolveTemplate(templates, name, variables), { template: name, variables }, settings);
      },
    },
  };
}
export const { toast } = createJsonServer();
