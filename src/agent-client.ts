import { agentFlow, parseAgent, validateAnswers, type Answers, type AgentDesign } from './agent.js';
import { parseFrame, actions, type Frame, validId } from './flow.js';
import { stale } from './history.js';
import { watchLogout } from './disconnect.js';
import { openStream } from './stream.js';
import { notificationTitle, type NotificationJSON } from './json.js';
import { notifyInbox, mountInbox } from './inbox.js';
import { panel, el, button } from './panel.js';
import { say, type Label, type Labels } from './labels.js';
export type Decision = { id: string; seq: number; event: string; answers: Answers };
type Options = {
  scope: string;
  preview?: boolean;
  labels?: Labels;
  onError?: (e: unknown) => void;
  onFrame?: (frame: Frame) => void;
} & (
  | { url: string; id?: string }
  | { subscribe: (receive: (frame: Frame) => void) => () => void; respond: (command: Decision) => Promise<void> }
);
type Word = (text: Label) => string;
function fields(form: HTMLFormElement, design: AgentDesign, word: Word) {
  const read = new Map<string, () => string | number | boolean>();
  for (const field of design.fields) {
    const label = el('label', field.label + (field.required ? ' *' : ''));
    const { kind, required } = field;
    const name = 'agent-' + field.name;
    if (kind === 'choice' || kind === 'rating') {
      const group = el('fieldset'),
        choices = el('div', '', 'choices');
      group.append(el('legend', label.textContent ?? ''), choices);
      const options = kind === 'rating' ? ['1', '2', '3', '4', '5'] : (field.options ?? []);
      for (const value of options) {
        const option = el('label'),
          control = el('input');
        Object.assign(control, { type: 'radio', name, required, value });
        control.setAttribute('aria-label', kind === 'rating' ? value + ' ' + word('stars') : value);
        option.append(control, el('span', kind === 'rating' ? '★' : value));
        choices.append(option);
      }
      if (kind === 'rating') choices.classList.add('stars');
      read.set(field.name, () => {
        const value = choices.querySelector<HTMLInputElement>('input:checked')?.value ?? '';
        return kind === 'rating' && value ? Number(value) : value;
      });
      form.append(group);
      continue;
    }
    const input = el(kind === 'select' ? 'select' : kind === 'textarea' ? 'textarea' : 'input');
    if (input instanceof HTMLSelectElement) {
      input.add(new Option(word('Select…'), ''));
      for (const value of field.options ?? []) input.add(new Option(value, value));
    } else if (input instanceof HTMLInputElement && kind === 'checkbox') {
      input.type = 'checkbox';
    } else {
      input.placeholder = field.placeholder ?? '';
      input.maxLength = kind === 'textarea' ? 2000 : 500;
    }
    input.name = name;
    input.required = required;
    read.set(field.name, () =>
      input instanceof HTMLInputElement && kind === 'checkbox' ? input.checked : input.value,
    );
    if (kind === 'checkbox') label.prepend(input);
    else label.append(input);
    form.append(label);
  }
  return () => validateAnswers(design.fields, Object.fromEntries([...read].map(([key, get]) => [key, get()])));
}
export function mountAgent(host: HTMLElement, input: unknown, options: Options) {
  const d = parseAgent(input),
    flow = agentFlow(d),
    word: Word = (text) => say(options.labels, text);
  const box = panel(
    host,
    d,
    `
 header,footer,.choices{display:flex;align-items:center;gap:9px;flex-wrap:wrap}header{font-size:13px;font-weight:600;color:var(--tint);margin-bottom:12px}
 header b{background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 72%,white),var(--accent));display:grid;place-items:center;color:white;border-radius:10px;width:31px;height:31px;font-size:18px}
 header small{margin-left:auto;font-weight:400}p{margin-top:5px;white-space:pre-wrap}
 form{display:grid;gap:13px;margin-top:16px;font-size:13px}label,legend{font-weight:500}legend{padding:0}
 .choices{margin-top:6px;gap:6px}.choices label{position:relative;cursor:pointer}.choices input{position:absolute;opacity:0}
 .choices span{display:block;background:var(--wash);border-radius:9px;padding:8px 11px}
 .choices label:focus-within span{outline:2px solid var(--tint)}
 .choices input:checked+span{color:var(--tint);box-shadow:inset 0 0 0 1px currentColor;background:color-mix(in srgb,var(--accent) 10%,transparent)}
 .stars span{padding:0 4px;font-size:25px;background:none;color:var(--muted)}
 .stars label:has(~label input:checked) span,.stars input:checked+span{color:var(--tint);box-shadow:none;background:none}
 footer{margin:2px 0 -7px;gap:0}footer button{flex:1;position:relative;font-size:14px}footer button+button{color:var(--muted)}
 footer button+button:before{content:"";position:absolute;inset-inline-start:0;height:50%;top:25%;width:1px;background:var(--line)}
 progress{appearance:none;border:0;border-radius:6px;overflow:hidden;width:100%;height:6px;display:block;margin-top:14px;background:color-mix(in srgb,var(--accent) 22%,transparent)}
 progress::-webkit-progress-bar{background:none}
 progress::-webkit-progress-value{background-color:var(--accent);border-radius:6px;transition:width .6s cubic-bezier(.22,1,.36,1)}
 progress::-moz-progress-bar{background-color:var(--accent);border-radius:6px}
 progress:indeterminate::-moz-progress-bar{background:none}
 @media(prefers-reduced-motion:reduce){progress::-webkit-progress-value{transition:none}}
 @media(forced-colors:active){progress{height:10px;border:1px solid CanvasText;background:Canvas;forced-color-adjust:none}progress::-webkit-progress-value{background-color:Highlight}progress::-moz-progress-bar{background-color:Highlight}header b{background:none;color:CanvasText}}
 @media(prefers-reduced-motion:no-preference) and (forced-colors:none){
 progress:not([value="100"]){background-size:50% 100%;background-repeat:no-repeat;animation:flow 1.8s linear infinite}
 progress::-webkit-progress-inner-element,progress::-webkit-progress-bar{background-size:inherit;background-position:inherit;background-repeat:inherit}
 progress:not([value="100"])::-webkit-progress-value{background-image:linear-gradient(90deg,#0000,#ffffffa6,#0000);background-size:inherit;background-position:inherit;background-repeat:inherit}
 progress:not([value="100"])::-moz-progress-bar{background-image:linear-gradient(90deg,#0000,#ffffffa6,#0000);background-size:inherit;background-position:inherit;background-repeat:inherit}}
 @keyframes flow{from{background-position:-100% 0}to{background-position:200% 0}}
 [role=alert]:empty{display:none}
 `,
  );
  const status = el('p');
  status.setAttribute('role', 'alert');
  // The same nodes for the whole job, so that a screen reader reads a new title.
  const header = el('header'),
    heading = el('h3'),
    main = el('div');
  heading.setAttribute('aria-live', 'polite');
  heading.tabIndex = -1;
  let current: Frame | undefined,
    drawn = '',
    closed = false;
  function error(e: unknown) {
    if (!closed) {
      status.textContent = word('Unable to continue. Check your response or reconnect.');
      options.onError?.(e);
    }
  }
  const url = 'url' in options ? new URL(options.url, location.href) : null;
  if (url && url.origin !== location.origin) throw TypeError('Expected a same-origin endpoint');
  let stop = () => {};
  async function send(cmd: Decision) {
    if ('respond' in options) return options.respond(cmd);
    if (!url) throw Error('Missing endpoint');
    const res = await fetch(url.href, {
      method: 'POST',
      // A sign-in page is not an answer.
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw Error('Response rejected');
  }
  function receive(raw: unknown) {
    if (closed) return;
    const f = parseFrame(raw);
    if (('id' in options && options.id && options.id !== f.id) || (current && current.id !== f.id))
      throw Error('Unexpected job');
    if (current && stale(current, f.seq, f.sentAt)) return;
    // A new run may use the same form. Its fields must not keep the previous answers.
    if (current && f.seq <= current.seq) drawn = '';
    const node = flow.states[f.state];
    if (!node) throw Error('Unknown step');
    current = f;
    if (f.done && url) stop();
    status.textContent = '';
    box.hidden = !f.notification;
    if (!f.notification) return;
    const title = notificationTitle(f.notification);
    if (heading.textContent !== title) heading.textContent = title;
    const progress = f.notification.content.find((b) => b.kind === 'progress');
    const result =
      f.state === 'success' ? f.notification.content.map((b) => (b.kind === 'description' ? b.text : '')).join('') : '';
    // In the same step only the numbers change. What a person typed, or reached with the keyboard, stays.
    const step = JSON.stringify([f.state, f.done, result, progress?.kind]);
    if (step !== drawn) {
      drawn = step;
      draw(f, node.notification, result, progress?.kind === 'progress');
    }
    if (progress?.kind === 'progress') {
      const meter = main.querySelector('progress'),
        words = main.querySelector('small');
      if (meter) meter.value = progress.value;
      if (words) words.textContent = progress.value + '%';
    }
    notifyInbox(
      {
        id: f.id,
        seq: options.preview ? 0 : f.seq,
        sentAt: f.sentAt,
        title,
        category: d.category,
        sender: d.sender,
        app: d.app,
        active: !f.done,
      },
      options.scope,
    );
    options.onFrame?.(f);
  }
  function draw(f: Frame, doc: NotificationJSON, result: string, measured: boolean) {
    const { activeElement } = box.getRootNode() as ShadowRoot,
      focused = main.contains(activeElement);
    header.replaceChildren(
      el('b', f.state === 'success' ? '✓' : d.mode === 'approval' ? '✦' : '↗'),
      d.sender,
      el('small', d.app),
    );
    main.replaceChildren();
    if (!heading.isConnected) box.replaceChildren(header, heading, main, status);
    if (f.state === 'review') main.append(el('p', d.message));
    if (result && result !== d.sender) main.append(el('p', result));
    if (f.state === 'running') {
      const meter = el('progress');
      meter.max = 100;
      meter.setAttribute('aria-label', d.running);
      if (measured) main.append(el('small'));
      main.append(meter);
    }
    if (!f.done) {
      const form = el('form'),
        footer = el('footer');
      form.onsubmit = (e) => e.preventDefault();
      const read = f.state === 'review' ? fields(form, d, word) : () => ({});
      let busy = false;
      async function act(event: string) {
        const now = current;
        if (closed || busy || !now || (event === 'approve' && !HTMLFormElement.prototype.reportValidity.call(form))) return;
        busy = true;
        status.textContent = '';
        const buttons = footer.querySelectorAll('button');
        buttons.forEach((b) => {
          b.ariaDisabled = 'true';
        });
        try {
          await send({
            id: now.id,
            seq: now.seq,
            event,
            answers: event === 'approve' || event === 'submit' ? read() : {},
          });
        } catch (e) {
          if (form.isConnected) error(e);
        } finally {
          busy = false;
          buttons.forEach((b) => {
            b.ariaDisabled = null;
          });
        }
      }
      for (const a of actions(doc)) {
        if (!a.value) continue;
        const event = a.value,
          b = button(a.label, () => void act(event));
        if (event !== 'reject' && event !== 'approve') {
          b.type = 'submit';
          b.onclick = null;
          form.onsubmit = (e) => {
            e.preventDefault();
            void act(event);
          };
        }
        footer.append(b);
      }
      if (footer.childElementCount) {
        form.append(footer);
        main.append(form);
      }
    }
    // The button that had the focus is gone. What comes next starts at the title.
    if (focused) heading.focus({ preventScroll: true });
  }
  box.append(el('p', word('Connecting…')), status);
  // A custom subscription may synchronously deliver a frame or sign out during setup.
  const unwatch = watchLogout(dispose);
  function dispose() {
    if (closed) return;
    closed = true;
    unwatch();
    box.remove();
    stop();
  }
  try {
    if (url)
      stop = openStream(url.href, {
        message(data) {
          try {
            receive(data);
          } catch (e) {
            error(e);
          }
        },
        error,
        open() {
          status.textContent = '';
        },
      });
    else if ('subscribe' in options) stop = options.subscribe(receive);
    if (closed) stop();
    return dispose;
  } catch (e) {
    dispose();
    throw e;
  }
}
const plain = 'padding:5px 8px;border:0;color:inherit;background:none;cursor:pointer;font:inherit;font-size:12px';
// The caller supplies a fresh, authenticated task list on each visit. Closing a
// card only hides its view. The worker and its subscription continue.
export function mountWorkspace(
  root: HTMLElement,
  options: {
    scope: string;
    design: AgentDesign;
    jobs: { id: string; url: string; design?: AgentDesign }[];
    labels?: Labels;
    onOpen?: (item: import('./inbox.js').InboxItem) => void;
    onError?: (error: unknown) => void;
  },
) {
  const { scope, jobs, onError, labels } = options,
    design = parseAgent(options.design),
    word: Word = (text) => say(labels, text);
  const cards = new Map<string, HTMLElement>();
  const tray = el('div'),
    feed = el('div');
  const wrap = el('div');
  wrap.tabIndex = -1;
  wrap.style.display = 'grid';
  wrap.style.gap = '12px';
  // Its item in the Inbox opens it too, until somebody clears the Inbox.
  const show = button(word('Show hidden tasks'), () => {
    const hidden = Array.from(cards.values()).filter((card) => card.hidden);
    for (const card of hidden) card.hidden = false;
    show.hidden = true;
    hidden[0]?.focus({ preventScroll: true });
  });
  show.hidden = true;
  show.style.cssText = 'justify-self:start;' + plain;
  tray.style.display = 'grid';
  tray.style.gap = '12px';
  wrap.append(tray, show, feed);
  const stops = [
    mountInbox(feed, design.inbox, {
      scope,
      theme: design.theme,
      accent: design.accent,
      radius: design.radius,
      ...(labels && { labels }),
      ...(onError && { onError }),
      onOpen(item) {
        const card = cards.get(item.id);
        if (card) {
          card.hidden = false;
          show.hidden = !Array.from(cards.values()).some((other) => other.hidden);
          card.scrollIntoView({ block: 'nearest' });
          card.focus({ preventScroll: true });
        }
        options.onOpen?.(item);
      },
    }),
  ];
  try {
    for (const task of jobs) {
      if (!validId(task.id) || cards.has(task.id)) throw TypeError('Invalid task id');
      const card = el('div'),
        host = el('div'),
        close = button(word('Hide'), () => {
          card.hidden = true;
          show.hidden = false;
          // The button goes away with its card.
          (Array.from(cards.values()).find((other) => !other.hidden) ?? wrap).focus({ preventScroll: true });
        });
      card.tabIndex = -1;
      card.dataset.job = task.id;
      cards.set(task.id, card);
      close.setAttribute('aria-label', word('Hide task') + ' ' + task.id);
      close.style.cssText = 'display:block;margin:0 0 4px auto;' + plain;
      card.append(close, host);
      tray.append(card);
      stops.push(
        mountAgent(host, task.design ?? design, {
          scope,
          url: task.url,
          id: task.id,
          ...(labels && { labels }),
          ...(onError && { onError }),
        }),
      );
    }
    root.append(wrap);
  } catch (e) {
    for (const stop of stops) stop();
    throw e;
  }
  const unwatch = watchLogout(dispose);
  function dispose() {
    if (!stops.length) return;
    unwatch();
    for (const stop of stops.splice(0)) stop();
    wrap.remove();
  }
  return dispose;
}
