import { createFlash } from './core.js';
import { diagnostic } from './card-loader.js';
import { notificationTitle } from './json.js';
import { showCard } from './cards.js';
import { toast } from './renderer.js';
import { execute } from './quick.mjs';
import { parseFrame, type Frame } from './flow.js';
export type Command = { id: string; seq: number; event: string };
export type LiveOptions = {
  onAction?: (command: Command) => unknown;
  onFrame?: (frame: Frame) => void;
  onError?: (error: unknown) => void;
  /** Cards without `appearance` look like the other toasts of the viewport. */
  themed?: boolean;
};
export function createLiveReceiver(options: LiveOptions = {}) {
  const receive = frameReceiver(options);
  return (input: unknown) => receive(parseFrame(input));
}
export function frameReceiver(options: LiveOptions) {
  const seen = new Map<string, { seq: number; closed?: string }>();
  return (f: Frame) => {
    const last = seen.get(f.id);
    if (last && f.seq <= last.seq) {
      diagnostic('Ignored stale update ' + f.id + ' #' + f.seq);
      return false;
    }
    const { notification: doc, id, seq } = f;
    const entry: { seq: number; closed?: string } = { seq };
    // Someone closed this card. It returns with the next state or the result, not with the next tick.
    if (doc && !f.done && last?.closed === f.state) entry.closed = f.state;
    else if (doc) {
      const event = createFlash(doc.type, notificationTitle(doc), { id, duration: doc.behavior?.duration ?? 4000 });
      showCard(doc, {
        event,
        instanceKey: id + ':' + f.state,
        themed: !!options.themed,
        running: !f.done,
        onClose: () => {
          const now = seen.get(id);
          if (now) now.closed = f.state;
        },
        simulate: (a) => {
          if (a.type !== 'custom') return execute(a, event);
          if (!options.onAction || !a.value) throw Error('Action not connected');
          return options.onAction({ id, seq, event: a.value });
        },
      });
    } else toast.dismiss(id);
    seen.set(id, entry);
    if (seen.size > 256) seen.delete(seen.keys().next().value ?? id);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sonner-ssr:frame', { detail: f }));
    options.onFrame?.(f);
    return true;
  };
}
