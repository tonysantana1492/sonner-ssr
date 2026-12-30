import { advances, frameHistory } from './history.js';
import { emit } from './emit.js';
import { asFlash, showCard } from './cards.js';
import { logoutVersion } from './disconnect.js';
import { expire, findToast, serial as toastVersion } from './toast-store.js';
import { execute } from './quick.mjs';
import { parseFrame, type Frame } from './flow.js';
export type Command = { id: string; seq: number; event: string };
export type LiveOptions = {
  onAction?: (command: Command) => unknown;
  onFrame?: (frame: Frame) => void;
  onError?: (error: unknown) => void;
};
export function createLiveReceiver(options: LiveOptions = {}) {
  const receive = frameReceiver(options);
  return (input: unknown) => receive(parseFrame(input));
}
// A new connection may be mounted before a previous action has settled.
let serial = 0;
export function frameReceiver(options: LiveOptions, owned?: WeakSet<object>, ownResults = false) {
  const seen = frameHistory();
  // Positions retire with the bounded history. Retain no notification documents.
  const runs = new WeakMap<object, number>();
  return (f: Frame) => {
    const session = logoutVersion;
    const previous = seen.active.get(f.id);
    const entry = seen.accept(f);
    if (!entry) {
      emit('diagnostic', 'Ignored stale update ' + f.id + ' #' + f.seq);
      return false;
    }
    const { notification: doc, id, seq } = f;
    if (doc && !entry.closed) {
      // Only an advancing sequence of the same run may inherit pending actions and focus.
      const run = (previous && advances(previous.seq, seq) && runs.get(previous)) || ++serial;
      runs.set(entry, run);
      const event = asFlash(doc, id);
      // The frame has an explicit id. A replacement from a synchronous subscriber gets a later version.
      const version = toastVersion + 1;
      showCard(doc, {
        event,
        instanceKey: id + ':' + run + ':' + f.state,
        running: !f.done,
        onClose: () => {
          if (!f.done) entry.closed = f.state;
        },
        simulate: (a) => {
          if (a.type !== 'custom') return execute(a, event);
          if (!options.onAction || !a.value) throw Error('Action not connected');
          return options.onAction({ id, seq, event: a.value });
        },
      });
      // A session reset clears its results too. A single job's result outlives its stream.
      if (owned && (ownResults || !f.done)) {
        const item = findToast(id);
        if (item?.version === version) owned.add(item);
      }
    } else if (!doc) {
      const item = findToast(id);
      if (item && (!owned || owned.has(item))) expire(item);
    }
    if (session === logoutVersion) emit('frame', f);
    if (session === logoutVersion) options.onFrame?.(f);
    return true;
  };
}
