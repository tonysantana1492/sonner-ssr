import { parseFlow, type State, type Flow } from './flow.js';
import type { Block, JsonAction } from './json.js';
import type { Kind } from './core.js';
function step(
  title: string,
  description: string,
  type: Kind,
  on: State['on'] = {},
  buttons: JsonAction[] = [],
  meter = false,
): State {
  const content: Block[] = [
    {
      kind: 'row',
      gap: 12,
      children: [
        { kind: 'icon', name: type, size: 26 },
        {
          kind: 'column',
          children: [
            { kind: 'title', text: title },
            { kind: 'description', text: description },
          ],
        },
      ],
    },
  ];
  if (meter) content.push({ kind: 'progress', value: 0 });
  if (buttons.length) content.push({ kind: 'actions', items: buttons });
  return {
    notification: {
      version: 1,
      type,
      appearance: { preset: 'glass', accent: '#6486ed', radius: 19, position: 'bottom-right', mobile: 'top-center' },
      behavior: { sticky: !!Object.keys(on).length, duration: 6000 },
      content,
    },
    on,
  };
}
const button = (label: string, value: string, icon: JsonAction['icon'] = 'accept'): JsonAction => ({
  type: 'custom',
  label,
  value,
  close: false,
  icon,
  variant: 'plain',
});
/** A flow to start from: 'export', 'approval' or 'rating'. */
export function flowTemplate(kind = 'export'): Flow {
  const failed = step(
    'Export paused',
    'Check your connection and try again.',
    'error',
    { retry: 'working', cancel: '$dismiss' },
    [button('Retry', 'retry', 'retry'), button('Cancel', 'cancel', 'dismiss')],
  );
  const states: Record<string, State> =
    kind === 'approval'
      ? {
          request: step(
            'Access request',
            'Maya wants to join your workspace.',
            'info',
            { accept: 'approved', decline: 'declined' },
            [button('Accept', 'accept'), button('Decline', 'decline', 'decline')],
          ),
          approved: step('Access granted', 'Maya can now join.', 'success'),
          declined: step('Request declined', 'Access was not granted.', 'warning', { undo: 'request' }, [
            button('Undo', 'undo', 'undo'),
          ]),
        }
      : kind === 'rating'
        ? {
            rating: step(
              'Rate your experience',
              'How did we do?',
              'info',
              Object.fromEntries([1, 2, 3, 4, 5].map((n) => ['rate' + n, 'thanks'])),
              [1, 2, 3, 4, 5].map((n) => button(String(n), 'rate' + n, 'save')),
            ),
            thanks: step('Thank you', 'Your feedback was received.', 'success'),
          }
        : {
            working: step(
              'Preparing report',
              'Quarterly results · PDF',
              'info',
              { complete: 'ready', fail: 'failed', cancel: '$dismiss' },
              [button('Cancel', 'cancel', 'dismiss')],
              true,
            ),
            ready: step('Your report is ready', 'Quarterly results · 2.4 MB', 'success', {}, [
              { type: 'download', label: 'Download', url: '/report.pdf', variant: 'plain' },
              { type: 'share', label: 'Share', url: '/report.pdf' },
            ]),
            failed,
          };
  return parseFlow({ version: 1, initial: Object.keys(states)[0], states });
}
/** Draft a flow from words, without a model. */
export function suggestFlow(description: string) {
  const s = description.toLowerCase();
  const flow = flowTemplate(
    /approv|access|acept|aprob|invita/.test(s)
      ? 'approval'
      : /rating|stars|encuesta|estrellas/.test(s)
        ? 'rating'
        : 'export',
  );
  const colors: Record<string, string> = {
    blue: '#3457d5',
    azul: '#3457d5',
    rojo: '#cf3351',
    red: '#cf3351',
    verde: '#08855d',
    green: '#08855d',
    purple: '#7148cc',
    morado: '#7148cc',
  };
  for (const state of Object.values(flow.states)) {
    const a = state.notification.appearance ?? {};
    a.accent =
      s.match(/#[0-9a-f]{6}/)?.[0] ??
      Object.entries(colors).find(([key]) => new RegExp('\\b' + key + '\\b').test(s))?.[1] ??
      '#3457d5';
    if (/dark|oscur/.test(s)) {
      a.background = '#191b23';
      a.foreground = '#ffffff';
    }
    if (/minimal/.test(s)) a.preset = 'minimal';
    if (/solid|sólid/.test(s)) a.preset = 'solid';
    if (/\btop\b|arriba/.test(s)) a.position = 'top-center';
  }
  return flow;
}
/** Ask your model for a flow, and check its answer. */
export async function designFlow(
  request: { description: string; image?: string },
  generate: (request: { description: string; image?: string; example: Flow }) => Promise<unknown>,
) {
  return parseFlow(await generate({ ...request, example: suggestFlow(request.description) }));
}
