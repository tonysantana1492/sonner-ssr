import { cookies } from 'next/headers';
import Link from 'next/link';
import { Editor } from './editor';
import { batch, fail, remove } from './actions';

export default async function Home() {
  const jar = await cookies();
  const name = jar.get('demo-user')?.value;
  const signedIn = jar.has('demo-session');
  return (
    <main>
      <h1>
        Server notifications
        <br />
        you can try.
      </h1>
      <p>Run a real Next.js action. Watch the message arrive, even after a redirect.</p>
      <div className="grid">
        <section className="wide">
          <h2>{name ? 'Edit a user' : 'Create a user'}</h2>
          <p>Try an empty name for validation. Sample data stays in this browser for 15 minutes.</p>
          <Editor name={name} />
          {name && (
            <form action={remove}>
              <button type="submit" className="secondary">
                Delete user
              </button>
              <Link href="/users">View user →</Link>
            </form>
          )}
          <pre>
            {'await toast.success("' +
              (name ? 'User updated' : 'User created') +
              '", { description: name });\nredirect("/users");'}
          </pre>
        </section>
        <section>
          <h2>Batch delivery</h2>
          <p>Three events, two distinct messages. Matching notifications are grouped for 800 ms.</p>
          <form action={batch}>
            <button type="submit">Send batch</button>
          </form>
          <pre>
            {
              'await toast.success("Report saved");\nawait toast.info("Export queued");\nawait toast.info("Export queued");'
            }
          </pre>
        </section>
        <section>
          <h2>Server error</h2>
          <p>Simulate a failed upload. Error notifications stay visible for eight seconds.</p>
          <form action={fail}>
            <button type="submit">Simulate error</button>
          </form>
          <pre>{'await toast.error("Upload failed", {\n  description: "Example failure. No file was sent."\n});'}</pre>
        </section>
        <section className="wide">
          <h2>Session redirect</h2>
          <p>Simulated authentication through a POST Route Handler. No account required.</p>
          <form action="/session" method="post">
            <button type="submit">{signedIn ? 'Sign out' : 'Sign in'}</button>
          </form>
          <pre>
            {(signedIn ? 'await toast.info("Signed out");' : 'await toast.success("Signed in");') +
              '\nreturn new Response(null, { status: 303, headers: { Location: "/" } });'}
          </pre>
        </section>
      </div>
    </main>
  );
}
