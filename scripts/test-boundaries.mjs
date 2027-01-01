// Run after npm run pack:demo. Optional CLI arguments filter by case name.
import { run } from './boundaries/browser.mjs';
import './boundaries/delivery.mjs';
import './boundaries/windows.mjs';
import './boundaries/revisions.mjs';
import './boundaries/group-windows.mjs';
import './boundaries/concurrent.mjs';
import './boundaries/agents.mjs';
import './boundaries/gestures.mjs';
import './boundaries/options.mjs';
import { closeSockets } from './boundaries/socket.mjs';

try {
  await run();
} finally {
  closeSockets();
}
