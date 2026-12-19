# sonner-ssr

Send a notification from a Next.js Server Action and show it on the destination page after a redirect. Keep your existing Sonner UI.

**2.0 beta • ESM • App Router.** This branch contains a breaking change. The public 1.x package uses a different API. [Migration guide](#migrating-from-1x) · [Playground](#run-the-playground) · [Design and evidence](docs/design.md) · [Measurements](docs/benchmarks.md)

## Try the beta locally

[Read the documentation](https://tonysantana1492.github.io/sonner-ssr/). In an existing Next.js 16 / React 19 App Router project with Git and Node 24, install the beta from the review branch. npm runs the TypeScript build during installation. Pin a reviewed commit in place of the branch for reproducible builds.

```sh
npm install git+https://github.com/tonysantana1492/sonner-ssr.git#feat/server-flash-v2 sonner@2.0.8
openssl rand -hex 32
```

Save the random output as `SONNER_SSR_SECRET` in your server environment. Keep it consistent across replicas and private. Never prefix it with `NEXT_PUBLIC_` or pass it to a client component.

Add one component to a shared dynamic layout.

```tsx
// app/layout.tsx
import { Notifications } from 'sonner-ssr/next';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Notifications durations={{ error: 8000 }} />
      </body>
    </html>
  );
}
```

Already have a Sonner toaster? Keep it and put `<FlashToaster />` from `sonner-ssr/next` after it inside Suspense. Use only one of these two setups.

Write before redirecting. This example uses a public message suitable for anyone sharing the same browser.

```ts
// app/actions.ts
'use server';
import { redirect } from 'next/navigation';
import { toast } from 'sonner-ssr/server';

export async function finishTutorial() {
  await toast.success('Tutorial complete');
  redirect('/dashboard');
}
```

Attach the action to a form with `<form action={finishTutorial}><button type="submit">Finish</button></form>`. The receiver reads signed cookies during server rendering. React passes validated data to the browser. The receiver expires each cookie before handing it to your adapter.

## Pick the delivery path

| Situation | API | Trade-off |
| --- | --- | --- |
| Client click | Sonner directly | No transport needed |
| Form stays on the same page | Return `createFlash()` and call `useFlash()` | No cookie or secret needed |
| Action or POST handler redirects | `await toast.success(...)` then `redirect()` in an action or return HTTP 303 in a POST handler | Short-lived browser cookie and dynamic rendering |
| Background worker or strict once-only requirement | Use a durable server queue | Outside this package's guarantees |

### Same-page form state

```tsx
// app/validate.ts
'use server';
import { createFlash, type Flash } from 'sonner-ssr';

export async function validate(_: Flash | null, form: FormData) {
  return String(form.get('name') ?? '').trim()
    ? createFlash('success', 'Ready')
    : createFlash('error', 'Enter a name');
}
```

```tsx
// app/form.tsx
'use client';
import { useActionState } from 'react';
import { useFlash } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import { validate } from './validate';

export function Editor() {
  const [state, action] = useActionState(validate, null);
  useFlash(state, sonnerAdapter());
  return <form action={action}><input name="name" /><button type="submit">Check</button></form>;
}
```

### Tenant and session binding

Derive `scope` from **trusted server-side** authentication on both sides of the redirect. Use the same stable, unambiguous value in the action and layout. Never take it from an unchecked form field. Set the scope for the destination session when logging in. Use generic messages for anonymous transitions.

```tsx
// In your server action, after authenticating and authorizing
const scope = JSON.stringify([tenant.id, session.id]);
const { toast } = createServer({ scope, ttl: 20 });
await toast.info('Changes saved', { toasterId: 'dashboard' });

// In the destination layout, derive scope again and render
<>
  <Toaster id="dashboard" />
  <FlashToaster scope={scope} />
</>
```

Import `createServer` from `sonner-ssr/server`. Scope is covered by the signature and stays server-side. The default scope is public. Cookies are **readable**, including by other tabs and scripts on your origin. Only send non-sensitive display text.

### Community options

```tsx
import { FlashViewport } from 'sonner-ssr/sonner';
import { FlashToaster } from 'sonner-ssr/next';

export function Notifications() {
  return <>
    <FlashViewport closeButton closeButtonPosition="right"
      mobileBreakpoint={740} mobile={{ position: 'top-center', visibleToasts: 2 }} />
    <FlashToaster durations={{ error: 8000, success: 3000 }} dedupeMs={800} />
  </>;
}
```

Use the optional viewport in place of Sonner's Toaster. The breakpoint switches the specified props and leaves Sonner's built-in CSS media queries intact. Close placement uses Sonner's existing CSS variables in styled mode. Per-event duration overrides per-kind defaults. Content grouping is off by default. Within the configured window it compares type, title, description, metadata in insertion order and toaster ID. Separate submissions get separate delivery IDs.

### Your UI, translations and lifecycle hooks

In a Server Component call `const deliveries = await readFlashes()` from `sonner-ssr/server` or use `createServer({ scope }).read()`. Pass just these deliveries to a Client Component.

```tsx
'use client';
import { FlashReceiver } from 'sonner-ssr/client';
import { sonnerAdapter } from 'sonner-ssr/sonner';
import type { Delivery } from 'sonner-ssr/transport';

const labels: Record<string, string> = { 'settings.saved': 'Ajustes guardados' };
export function Receiver({ deliveries }: { deliveries: Delivery[] }) {
  return <FlashReceiver deliveries={deliveries}
    adapter={sonnerAdapter({ translate: key => labels[key] ?? key })}
    onEvent={(event, status) => console.debug(status, event.type)} />;
}
```

Any synchronous `(event: Flash) => void` can replace the adapter. Render strings as text. Hooks report delivery to the adapter or suppression as a duplicate. They do not observe unrelated Sonner calls, animation completion or actual user attention.

## API and limits

| Export | Contract |
| --- | --- |
| `sonner-ssr` or `/core` | `createFlash(type, title, options?, ttlSeconds?)`, `isFlash(value, now?)`, plain types. No React dependency. |
| `/transport` | `createTransport({ secret, scope, ttl?, secure? })` returns async `write(jar, type, title, options?)` and `read(jar)`. Cookie jars must expose pending writes through getAll. |
| `/server` | `createServer(config?)`, `readFlashes()`, `toast.success/error/info/warning(title, options?)` resolving to the toast ID or null if full. Next.js only. |
| `/next` | `Notifications` mounts the viewport and receiver. `FlashToaster` alone accepts server config, durations and dedupeMs. |
| `/client` | `FlashReceiver`, `useFlash(event, adapter, options?)` and `createInbox()` for manual consumption. |
| `/sonner` | `sonnerAdapter`, `SonnerReceiver` and optional `FlashViewport`. |

- Titles up to 240 JS string units, descriptions up to 480. Duration 1–120,000 ms. IDs and toaster IDs use letters, digits, underscores or hyphens, up to 64 characters.
- Metadata accepts up to 12 scalar entries with identifier keys. Strings are limited to 160 characters. No callbacks, JSX, nested objects or HTML rendering.
- TTL defaults to 30 seconds, range 1–300. Each request sees up to six pending flash cookies and a 3,200-byte aggregate budget. A full queue returns null, so the business action can still redirect. Individual messages over 2,300 serialized UTF-8 bytes throw RangeError. Parallel HTTP responses cannot coordinate this limit. Avoid large batches.
- Client deduplication stores up to 128 keys per receiver. The grouping window is 0–60,000 ms. For action state use fresh IDs for separate submissions.
- Production defaults to Secure, host-only cookies with Path=/ and SameSite=Lax. Use HTTPS. Custom transport defaults to secure even in development.

## Delivery, caching and troubleshooting

Delivery is best effort. Each event gets its own cookie. Tabs share cookies. Usually the first active receiver consumes the event. Concurrent tabs can race, and a failed adapter can lose a consumed message. Expired and invalid messages are ignored. The adapter needs browser JavaScript. Cookies can be replayed until expiry. See [Security](SECURITY.md).

- **Missing toast** — mount one viewport before the receiver, check the same host, secret, scope, HTTPS and expiry on both requests. Await the write before redirecting. Only write inside Server Actions or Route Handlers.
- **Stale layout** — cookie reads opt the receiving route into dynamic rendering. Put the receiver in a dynamic segment. A background fetch to a Route Handler needs a subsequent server render, for example router.refresh(). Do not cache personalized results.
- **Two messages** — use a single receiver. Keep Sonner mounted across navigation. Repeated text may represent distinct actions. Enable dedupeMs only where grouping is desirable.
- **Strict CSP** — the bridge emits no script tags. Your framework and renderer still control their own script and style policy.

## Run the playground

From the repository root, run `pnpm install --frozen-lockfile --ignore-scripts` with pnpm 12.23.0, export a random server secret and run `npm run demo`. For a production build run `npm run build:demo` then `npm run start:demo`. The demo installs the packed artifact in its own node_modules. It simulates one user and a session using short-lived browser cookies. To deploy, use a Node host with the repository root as working directory, build with `npm run build:demo`, set a private secret, enable HTTPS and start with `npm run start:demo`.

## Migrating from 1.x

Replace the old `Toaster`, client `toast` and `useSonner` imports with imports from `sonner`. Remove `ToasterServerRegister`, bundled styles and references to `self.__toasts`. Add the server receiver and move redirect notifications to awaited calls from `/server`. This beta ships ESM only. See [changelog](CHANGELOG.md) and [contributing](CONTRIBUTING.md).

## Compatibility

Test target: Node 24, TypeScript 5.9.3, Next.js 16.5.3 App Router, React 19.2.9, Sonner 2.0.8. See [CI](https://github.com/tonysantana1492/sonner-ssr/actions) for browser results per commit. The demo exercises Node Server Actions and a separate Edge route handler for session writes. Next.js 16.5 flags its Edge runtime as deprecated. Prefer the default Node runtime for new projects. Hosted deployments, other versions and other Edge providers require separate validation.

MIT. Independent project by Tony Santana. Sonner is maintained by Emil Kowalski. Original license attribution retained.
