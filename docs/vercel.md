# Realtime on Vercel

Messages after a redirect or a Server Action need nothing special on Vercel: add `SONNER_SSR_SECRET` to the project and deploy. This guide is for [realtime notifications](realtime.md), the ones that reach a person in any tab, while a task runs or when someone else does something.

Two things change on Vercel:

- Your code runs in several instances that share no memory. The one that sends is often not the one that holds the open page, so they need a **Redis** between them.
- An open page keeps a request open. Vercel has a [time limit](https://vercel.com/docs/functions/configuring-functions/duration) for it, and charges for the memory of the instance meanwhile.

You need Node.js functions with [Fluid compute](https://vercel.com/docs/fluid-compute), the default in new projects. Leave out `runtime = 'edge'`, which cannot open a connection to Redis.

## 1. Set up realtime

```sh
npx sonner-ssr init --realtime
npm install redis
```

It adds `realtime` to your `Toaster` and creates `sonner.config.ts` and the route.

## 2. Add a Redis

Install a [Redis from the Marketplace](https://vercel.com/marketplace?category=storage&search=redis), or use your own, in the region of your functions. You need the address that starts with `redis://` or `rediss://`. A REST address does not work, because it cannot listen for messages. If your provider gives the variable another name, use that name below.

```ts
// lib/redis.ts
import { createClient } from 'redis';

export const publisher = createClient({
  url: process.env.REDIS_URL,
  // Vercel pauses an instance without requests, and its connections can die without notice.
  // Without these lines, the first message after a pause can wait for many minutes.
  pingInterval: 5_000,
  socket: {
    socketTimeout: 10_000,
    reconnectStrategy: (retries) => Math.min(retries * 100, 3_000),
  },
});
export const subscriber = publisher.duplicate();

for (const client of [publisher, subscriber]) {
  client.on('error', console.error);
  client.connect().catch(console.error);
}
```

Expect four connections for each instance, however many visitors it serves: Next.js loads this file once for pages and once for routes. Compare that with the limit of your Redis plan.

## 3. Connect your session and the Redis

```ts
// sonner.config.ts
import { defineConfig, redisStreamsBroker } from 'sonner-ssr/realtime';
import { publisher, subscriber } from './lib/redis';
import { getSession } from './lib/session';

const environment = process.env.VERCEL_ENV ?? 'development';

export const notifications = defineConfig({
  async auth(request) {
    const session = await getSession(request);
    return session ? session.userId : null;
  },
  broker: redisStreamsBroker({ client: publisher, subscriber, namespace: 'my-app-' + environment }),
  maxConnectionMs: 240_000,
});
export const notify = notifications.notify;
```

`getSession` is your own function. It must check the session on the server, because whoever it returns receives the messages.

The `namespace` of the broker keeps production apart from previews. All previews share one name. If they use the same user IDs with different data, add `process.env.VERCEL_GIT_COMMIT_REF` to it.

## 4. Set the limits of the route

```ts
// app/api/sonner-ssr/realtime/route.ts
import { notifications } from '../../../../sonner.config';

export const maxDuration = 300;
export const GET = notifications.GET;
```

Vercel stops a function at `maxDuration`, 300 seconds at most on Hobby. `maxConnectionMs` renews the connection before that, and the page opens the next one before the current one closes. Keep it below `maxDuration`.

```json
{
  "functions": {
    "app/api/sonner-ssr/realtime/route.ts": { "supportsCancellation": true }
  }
}
```

This goes in `vercel.json`. Without it, [Vercel does not tell the function](https://vercel.com/docs/functions/functions-api-reference#cancel-requests) that someone closed the page, and it runs, and costs, until the connection is renewed. With a `src` folder, write `src/app/…`.

## 5. Send from work that continues

An instance can stop once it has answered. Put what continues after the answer in [`after`](https://nextjs.org/docs/app/api-reference/functions/after), which needs Next.js 15.1.

```ts
// app/actions.ts
'use server';
import { after } from 'next/server';
import { getCurrentUser } from '../lib/session';
import { createPdf } from '../lib/reports';
import { notify } from '../sonner.config';

export async function createReport() {
  const user = await getCurrentUser();
  if (!user) throw new Error('Sign in first');
  const job = await notify(user.id).loading('Creating your report');

  after(async () => {
    try {
      await createPdf(user.id);
    } catch (error) {
      await job.error('Could not create your report');
      throw error;
    }
    await job.success('Your report is ready');
  });
}
```

`after` shares the time limit of the page or route that calls it. For longer work, or work that must survive a failure, use a queue or [Vercel Workflows](https://vercel.com/docs/workflows) and call `notify` from there.

## 6. Deploy

Add `SONNER_SSR_SECRET` (from `openssl rand -hex 32`) and `REDIS_URL` in the settings of the project, for Production and Preview, and deploy. The build loads your configuration, so it needs `REDIS_URL` too.

Then check it:

1. Sign in, and open the site in two tabs.
2. Start the report in one. The message shows in both.
3. Sign in as someone else in a private window. It shows nothing there.
4. `curl -i https://your-site.example/api/sonner-ssr/realtime` answers `401`.

## What it costs

[Vercel charges](https://vercel.com/docs/functions/usage-and-pricing) for memory while an instance has a request open, even if it only waits. Pages that share an instance share that memory.

- **Memory.** One page open for an hour uses 2 GB-hours with the default size. Hobby includes 360 a month, about 180 hours with at least one page open. A site that always has someone connected needs Pro: about 1,440 GB-hours a month for one instance, 15 to 26 dollars depending on the region.
- **Invocations.** With `maxConnectionMs: 240_000`, each connected page makes about 15 requests an hour. With the default of 60 seconds, about 60.
- **Your session store.** `auth` runs when a page connects and every 15 seconds after that. Raise `revalidateMs` to ask less often. A sign-out elsewhere then takes longer to close the page, unless you call `notifications.invalidate(userId)`, which makes the pages of that person ask again at once.

To spend less, use `realtime` only where someone is signed in, and share one connection between the tabs of a person with a [session version](realtime.md#tenants-groups-and-sessions).

If you only need a message after a form or a Server Action, leave `realtime` out. Those messages travel in the response and keep no connection open.

## If something fails

| What you see | What to do |
| --- | --- |
| It works on your computer, but only sometimes on Vercel | The broker is missing, and each instance has its own memory. See step 3 |
| `ECONNREFUSED 127.0.0.1:6379` in the build or the logs | `REDIS_URL` is missing in that environment |
| `401` while signed in | `getSession` does not recognize the request. Read its cookies from the `request` that `auth` receives. |
| Realtime stops at once, without an error | If you share a connection between tabs, `auth` and the `Toaster` must have the same `sessionKey` |
| `504` in the logs of the route | `maxConnectionMs` is not below `maxDuration` |
| The progress stops halfway | The work runs outside `after`, or passed the time limit |
| `Socket timeout` in the logs after a quiet time | Expected. The client found a dead connection and opened another. A message sent at that moment can fail, and the call rejects, so you can send it again |

Vercel's limits and prices in this guide are from December 2026.
