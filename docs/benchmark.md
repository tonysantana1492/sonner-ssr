# Bundle comparison · 2.5.1

Run `npm run build && npm run bench:compare` to repeat this test. The script installs pinned reference versions into a temporary directory, bundles named public exports individually and removes the temporary directory. No reference library ships with Sonner SSR.

| Browser entry | Exports | Minified bytes | gzip bytes |
| --- | --- | ---: | ---: |
| Sonner SSR 2.5.1 | toast, Toaster | 16,797 | 6,842 |
| Sonner 2.0.8 | toast, Toaster | 34,339 | 9,754 |
| React Toastify 11.0.5 | toast, ToastContainer | 31,097 | 9,547 |
| Sonner SSR agent client | mountAgent | 20,668 | 7,752 |
| Sonner SSR Inbox | mountInbox | 13,053 | 5,260 |
| Sonner SSR agent client with Inbox | mountWorkspace | 25,823 | 9,712 |

Local sample with Node 24.22.1 and esbuild 0.28.2, minified browser ESM, React and React DOM external, default Node gzip. Includes inline styles shipped by each entry. Other assets, application code, server code and external peer packages are excluded. The last three rows are optional standalone imports with overlapping code. The sizes should not be added. The renderer-only size budget uses a different entry point. These numbers describe download size for the specified imports. They do not measure runtime, reliability or feature parity.
