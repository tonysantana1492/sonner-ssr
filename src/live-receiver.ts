import { FrameHistory } from './history.js';
import { emit } from './emit.js';
import { asFlash, showCard } from './cards.js';
import { toast } from './renderer.js';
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
export function frameReceiver(options: LiveOptions) {
  const seen = new FrameHistory();
  return (f: Frame) => {
    const entry = seen.accept(f);
    if (!entry) {
      emit('diagnostic', 'Ignored stale update ' + f.id + ' #' + f.seq);
      return false;
    }
    const { notification: doc, id, seq } = f;
    if (doc && !entry.closed) {
      const event = asFlash(doc, id);
      showCard(doc, {
        event,
        instanceKey: id + ':' + f.state,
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
    } else if (!doc) toast.dismiss(id);
    emit('frame', f);
    options.onFrame?.(f);
    return true;
  };
}
