import { cookies } from 'next/headers';
import { toast } from 'sonner-ssr/server';

// Exercise the Edge writer separately from the Node Server Actions.
export const runtime = 'edge';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host'))
    return new Response(null, { status: 403 });
  const jar = await cookies();
  if (jar.has('demo-session')) {
    jar.delete('demo-session');
    await toast.info('Signed out');
  } else {
    jar.set('demo-session', 'on', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 900 });
    await toast.success('Signed in');
  }
  return new Response(null, { status: 303, headers: { Location: '/' } });
}
