import { createServer } from 'sonner-ssr/server';
import { notify } from '../../sonner.config';
import { templates } from '../templates';
const { toast } = createServer({ templates });
const sticky = { behavior: { sticky: true } };
const messages = {
  async Direct() {
    'use server';
    await toast.send({ type: 'info', title: 'Direct card', ...sticky });
  },
  async Template() {
    'use server';
    await toast.template('release', { name: 'Ada' });
  },
  async Plain() {
    'use server';
    await toast.success('Saved', { duration: 60000 });
  },
  async Notify() {
    'use server';
    await notify('reader').info('From realtime', sticky);
  },
};
export default function Page() {
  return Object.entries(messages).map(([name, send]) => (
    <form key={name} action={send}>
      <button type="submit">{name}</button>
    </form>
  ));
}
