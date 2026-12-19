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
