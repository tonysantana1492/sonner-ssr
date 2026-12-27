# Bundle comparison

Run `npm run build && npm run bench:compare` to repeat this test. The script installs pinned reference versions into a temporary directory, bundles named public exports individually and removes the temporary directory. No reference library ships with Sonner SSR.

| Browser entry | Exports | Minified bytes | gzip bytes |
| --- | --- | ---: | ---: |
| Sonner SSR 2.6.0 | toast, Toaster | 26,256 | 10,193 |
| Sonner SSR 2.5.1 | toast, Toaster | 16,797 | 6,842 |
| Sonner 2.0.8 | toast, Toaster | 34,339 | 9,754 |
| React Toastify 11.0.5 | toast, ToastContainer | 31,097 | 9,547 |
| Sonner SSR agent client | mountAgent | 22,860 | 8,562 |
| Sonner SSR Inbox | mountInbox | 15,286 | 6,244 |
| Sonner SSR agent client with Inbox | mountWorkspace | 29,884 | 11,269 |

Local sample with Node 24.22.1 and esbuild 0.28.2, minified browser ESM, React and React DOM external, default Node gzip. Includes inline styles shipped by each entry. Other assets, application code, server code and external peer packages are excluded. The last three rows are optional standalone imports with overlapping code. The sizes should not be added. The renderer-only size budget uses a different entry point. The figures count the first download, with code splitting, as Next.js, Vite and webpack do. The first card loads another 17,913 bytes gzip after the page, with its styles. A `Toaster` with `realtime` loads 53,100 bytes, 19,978 gzip, with the cards included. A bundler that writes a single file includes that code from the start, about 31 kB gzip in total. Since 2.5.1 the first download grew by 3,351 bytes gzip: the theme variables of Sonner, updates that keep what they do not mention, styled action buttons, the realtime option, `toast.send`, styles under a strict content security policy, `appearance`, `mobile` and `durations` for every message, toasts that keep the state of their content, `labels`, long messages that scroll and high contrast. `npm run size` fails when `toast` and `Toaster` pass 10,250 bytes gzip.

The figures of [earlier versions](benchmarks.md) are on their own page.

These numbers describe download size for the specified imports. They do not measure runtime, reliability or feature parity.
