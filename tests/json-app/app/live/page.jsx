'use client';
import { LiveNotifications } from 'sonner-ssr/live/client';
import { useState } from 'react';
export default function LivePage() {
  const [id, set] = useState('');
  const [flow, edit] = useState('');
  return (
    <>
      <textarea aria-label="Flow JSON" value={flow} onChange={(e) => edit(e.target.value)} />
      <button
        type="button"
        onClick={async () =>
          set(
            (
              await (
                await fetch('/events', {
                  method: 'PUT',
                  ...(flow && { body: flow, headers: { 'content-type': 'application/json' } }),
                })
              ).json()
            ).id,
          )
        }
      >
        Start job
      </button>
      {id && (
        <>
          <output>{id}</output>
          <LiveNotifications url={'/events?id=' + id} />
        </>
      )}
    </>
  );
}
