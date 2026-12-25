import { fileURLToPath } from 'node:url';

// Next.js comes from the repository, two folders up.
const root = fileURLToPath(new URL('../..', import.meta.url));
export default { turbopack: { root }, outputFileTracingRoot: root, experimental: { cpus: 2 } };
