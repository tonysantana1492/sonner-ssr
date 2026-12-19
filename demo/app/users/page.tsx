import { cookies } from 'next/headers';
import Link from 'next/link';
import { remove } from '../actions';
export default async function User() {
  const name = (await cookies()).get('demo-user')?.value;
  return (
    <main>
      <h1>{name || 'No user yet'}</h1>
      <p>Refresh this page to check that the notification has been consumed.</p>
      <form action={remove}>
        <Link href="/">← Back to playground</Link>
        {name && <button type="submit">Delete user</button>}
      </form>
    </main>
  );
}
