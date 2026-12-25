import { publicScope, type Config } from './transport.js';

/** Browsers keep the __Host- cookies of production only over HTTPS. */
export const secureByDefault = () => process.env.NODE_ENV === 'production';
/**
 * Public messages say nothing about a session, so the browser can read them and the page stays static. A scope or a
 * secret of its own needs the check on the server, which makes the page dynamic.
 */
export function browserFlash({ scope = publicScope, secret, secure = secureByDefault() }: Partial<Config> = {}) {
  return scope === publicScope && secret === undefined ? { secure } : undefined;
}
