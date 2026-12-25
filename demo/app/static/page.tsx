import Link from 'next/link';
import { finish, note } from '../actions';
export default function Static() {
  return (
    <main>
      <h1>Static page</h1>
      <p>Built once. Messages from Server Actions still arrive.</p>
      <form action={note}>
        <Link href="/">← Back to playground</Link>
        <button type="submit">Notify here</button>
        <button type="submit" formAction={finish}>
          Finish and return
        </button>
      </form>
    </main>
  );
}
