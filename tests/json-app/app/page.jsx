import { createJsonServer } from 'sonner-ssr/json/server';
import { templates } from './templates';
import example from '../../../docs/notification.proposal.json';
const { toast } = createJsonServer({ templates });
export default function Page() {
  async function send() {
    'use server';
    await toast.send(
      {
        ...example,
        behavior: { sticky: true },
        content: [
          { kind: 'icon', svg: '<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="6"/></svg>' },
          ...example.content.slice(1),
        ],
      },
      { redirect: '/done' },
    );
  }
  async function template() {
    'use server';
    await toast.template('release', { name: 'Renée' }, { redirect: '/done' });
  }
  return (
    <>
      <form action={send}>
        <button type="submit">Direct</button>
      </form>
      <form action={template}>
        <button type="submit">Template</button>
      </form>
    </>
  );
}
