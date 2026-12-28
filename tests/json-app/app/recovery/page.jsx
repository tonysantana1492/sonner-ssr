'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { createQueue, disconnectRealtime, NotificationInbox, toast, useFlash } from 'sonner-ssr';
import { publish, submit } from './actions';

export default function Recovery() {
  const [result, action, busy] = useActionState(submit, null);
  useFlash(result);
  const queue = useRef(null);
  const fail = useRef(false);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState(0);
  const [receipts, setReceipts] = useState([]);
  useEffect(() => {
    const current = createQueue({
      scope: 'reader',
      persist: true,
      delay: 60,
      retryMs: 150,
      onError: () => setErrors((n) => n + 1),
      async deliver(doc) {
        const reject = fail.current;
        fail.current = false;
        const res = await fetch('/recovery/delivery', {
          method: 'POST',
          body: JSON.stringify({ fail: reject }),
        });
        if (!res.ok) throw Error('Delivery unavailable');
        setReceipts((list) => [...list, doc.content.map((block) => block.text).join(' ')]);
        toast.send(doc);
      },
    });
    queue.current = current;
    setReady(true);
    return () => current.dispose();
  }, []);
  const enqueue = (title) => queue.current.send({ title, type: 'info', behavior: { sticky: true } });
  return (
    <main>
      <h1>Delivery recovery</h1>
      <form action={action}>
        <input aria-label="Name" name="name" />
        <button disabled={busy}>Save profile</button>
        <output aria-label="Issued">{result?.issuedAt}</output>
      </form>
      {ready && (
        <>
          {['First run', 'Restart', 'Late events', 'Burst', 'Finish'].map((step) => (
            <button key={step} onClick={() => publish(step)}>{step}</button>
          ))}
          <button onClick={() => {
            // Keep delivery deferred while the reader is editing, including on slower CI runners.
            document.querySelector('input[name="name"]').focus();
            ['One', 'Two', 'Three'].forEach(enqueue);
          }}>Queue reports</button>
          <button onClick={() => enqueue('Saved')}>Queue save</button>
          <button onClick={() => { fail.current = true; }}>Fail next delivery</button>
          <button onClick={() => queue.current.clear()}>Clear queue</button>
          <button onClick={() => disconnectRealtime()}>Sign out</button>
        </>
      )}
      <output aria-label="Errors">{errors}</output>
      <ol aria-label="Delivered">{receipts.map((text, i) => <li key={i}>{text}</li>)}</ol>
      <NotificationInbox scope="reader" />
    </main>
  );
}
