'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { toast } from 'sonner-ssr/server';
import { createFlash, type Flash } from 'sonner-ssr';

export async function save(_: Flash | null, form: FormData) {
  const name = String(form.get('name') ?? '').trim();
  if (!name || name.length > 40) return createFlash('error', 'Enter a name from 1 to 40 characters');
  const jar = await cookies();
  const editing = jar.has('demo-user');
  jar.set('demo-user', name, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 900 });
  await toast.success(editing ? 'User updated' : 'User created', { description: name });
  redirect('/users');
}
export async function remove() {
  (await cookies()).delete('demo-user');
  await toast.warning('User deleted');
  redirect('/');
}
export async function batch() {
  await toast.success('Report saved');
  await toast.info('Export queued');
  await toast.info('Export queued');
}
export async function fail() {
  await toast.error('Upload failed', { description: 'Example failure. No file was sent.' });
}
export async function note() {
  await toast.success('Saved without leaving');
}
export async function finish() {
  await toast.success('Finished', { redirect: '/static?done=1' });
}
