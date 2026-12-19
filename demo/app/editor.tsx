'use client';
import { useActionState } from 'react';
import { useFlash } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { save } from './actions';

export function Editor({ name }: { name?: string }) {
  const [state, action, busy] = useActionState(save, null);
  useFlash(state, sonnerAdapter());
  return (
    <form action={action}>
      <input aria-label="Name" placeholder="Enter a sample name" name="name" maxLength={40} defaultValue={name} />
      <button type="submit" disabled={busy}>
        {busy ? 'Saving…' : name ? 'Update user' : 'Create user'}
      </button>
    </form>
  );
}
