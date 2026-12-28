import * as tag from '../dist/rule-tags.js';
import { writeFileSync } from 'node:fs';
const object = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
// The validator refuses blank text by itself, so its compact rules leave this pattern out.
const written = '\\S';
const string = (maxLength = 480, pattern = written) => ({ type: 'string', minLength: 1, maxLength, pattern });
const choice = (s) => ({ type: 'string', enum: s.split(' ') });
const number = (maximum, minimum = 0) => ({ type: 'integer', minimum, maximum });
const array = (items, maxItems = 48) => ({ type: 'array', items, minItems: 1, maxItems });
const bool = { type: 'boolean' };
const color = string(7, '^#[a-fA-F0-9]{6}$');
const url = string(1024, '^(https?://(?![^/?#]*@)[^/\\s\\\\]|/(?!/))[^\\s\\\\]*$');
const svg = {
  ...string(32768, '^\\s*<svg[\\s>]'),
  description: 'A static SVG with shapes only: no scripts, styles, links, images, text or entities.',
};
// The rule of the id of a toast.
const id = string(64, '^[^\\s\\u0000-\\u001f\\u007f-\\u009f]+$');
const types = choice('link copy share download undo retry accept decline save reply more dismiss custom');
const icon = {
  oneOf: [{ ...types, enum: [...types.enum, 'none'] }, object({ url }, ['url']), object({ svg }, ['svg'])],
};
const action = object(
  {
    type: types,
    label: string(64),
    icon,
    url,
    value: string(1024),
    color,
    variant: choice('soft solid outline plain'),
    confirm: bool,
    close: bool,
  },
  ['type', 'label'],
);
action.allOf = [
  {
    if: { properties: { type: { enum: ['link', 'share', 'download'] } } },
    // biome-ignore lint/suspicious/noThenProperty: JSON Schema conditional keyword.
    then: { required: ['url'] },
    else: { not: { required: ['url'] } },
  },
  {
    if: { properties: { type: { const: 'copy' } } },
    // biome-ignore lint/suspicious/noThenProperty: JSON Schema conditional keyword.
    then: { required: ['value'] },
  },
];
const blocks = array({ $ref: '#/$defs/block' });
const kind = (values) => ({ kind: choice(values) });
const block = {
  description: 'Blocks go at most 8 levels deep.',
  oneOf: [
    object(
      {
        ...kind('title description text badge'),
        text: string(480),
        color,
        size: number(48, 10),
        weight: number(900, 100),
      },
      ['kind', 'text'],
    ),
    object({ ...kind('icon avatar image'), url, alt: string(120), size: number(320, 8) }, ['kind', 'url']),
    object({ ...kind('icon'), svg, alt: string(120), size: number(128, 8) }, ['kind', 'svg']),
    object({ ...kind('icon'), name: choice('success error warning info'), size: number(128, 8) }, ['kind', 'name']),
    object({ ...kind('progress'), value: number(100), label: string(120) }, ['kind', 'value']),
    object({ ...kind('divider spacer'), size: number(80) }, ['kind']),
    object({ ...kind('row column expandable'), children: blocks, gap: number(48), label: string(120) }, [
      'kind',
      'children',
    ]),
    object(
      {
        ...kind('actions'),
        items: array(action, 6),
        layout: choice('inline icons bottom'),
        labels: bool,
        divider: bool,
      },
      ['kind', 'items'],
    ),
  ],
};
const position = choice('top-left top-center top-right bottom-left bottom-center bottom-right');
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Sonner SSR notification v1',
  $defs: { block },
  ...object(
    {
      $schema: string(1024),
      version: { const: 1 },
      id,
      type: choice('success info warning error'),
      appearance: object({
        preset: choice('native glass progress solid minimal pressjet spotlight interactive compact outline monochrome'),
        position,
        mobile: position,
        theme: choice('light dark system'),
        accent: color,
        radius: number(64),
        padding: number(64),
        flat: bool,
        border: bool,
        still: bool,
        glow: bool,
        noIcon: { ...bool, description: 'A mark of the Studio. To show no icon, leave its block out of content.' },
        limit: number(10, 1),
        motion: choice('slide fade pop'),
        motionMs: number(3000),
        distance: number(160, -160),
        easing: choice('linear ease ease-in ease-out ease-in-out spring'),
        font: choice('system serif mono rounded'),
        background: color,
        foreground: color,
      }),
      content: blocks,
      expanded: blocks,
      behavior: object({
        duration: number(120000, 1),
        pauseOnExpand: bool,
        closeButton: bool,
        sticky: bool,
        gestures: bool,
        vibrate: bool,
        progress: bool,
        grouping: bool,
        startExpanded: bool,
      }),
    },
    ['version', 'type', 'content'],
  ),
};
writeFileSync('dist/notification.schema.json', JSON.stringify(schema, null, 2) + '\n');
// Keep the published schema intact. Ship the subset read by check() as compact tuples.
// Conditional requirements for action URLs and copy values are enforced by check().
function rule(r) {
  if (r.$ref === '#/$defs/block') return [tag.BLOCK];
  if (r.const === 1) return [tag.VERSION];
  if (r.oneOf) return [tag.CHOICE, r.oneOf.map(rule)];
  switch (r.type) {
    case 'object':
      return [
        tag.OBJECT,
        Object.fromEntries(Object.entries(r.properties).map(([key, value]) => [key, rule(value)])),
        r.required,
      ];
    case 'array':
      return [tag.ARRAY, rule(r.items), r.maxItems];
    case 'integer':
      return [tag.INT, r.minimum, r.maximum];
    case 'string':
      return r.enum
        ? [tag.ENUM, r.enum]
        : r.pattern !== written
          ? [tag.TEXT, r.maxLength, r.pattern]
          : [tag.TEXT, r.maxLength];
    case 'boolean':
      return [tag.BOOL];
    default:
      throw Error('Unsupported rule');
  }
}
writeFileSync('dist/schema.js', 'export default ' + JSON.stringify([rule(schema), rule(block)]) + ';\n');
const stateName = {
  ...string(63, '^[A-Za-z][A-Za-z0-9_-]{0,62}$'),
  // Every object in JavaScript has these names already.
  not: { enum: ['prototype', ...Object.getOwnPropertyNames(Object.prototype).filter((name) => /^[a-z]/i.test(name))] },
};
const flowSchema = {
  $schema: schema.$schema,
  title: 'Sonner SSR flow v1',
  ...object(
    {
      $schema: string(1024),
      version: { const: 1 },
      initial: stateName,
      states: {
        type: 'object',
        minProperties: 1,
        maxProperties: 32,
        propertyNames: stateName,
        additionalProperties: object(
          {
            position: object({ x: number(50000), y: number(50000) }, ['x', 'y']),
            notification: { $ref: 'notification.schema.json' },
            on: {
              description: 'Each custom action needs its event here, and close: false.',
              type: 'object',
              maxProperties: 32,
              propertyNames: stateName,
              additionalProperties: { anyOf: [stateName, { const: '$dismiss' }] },
            },
          },
          ['notification', 'on'],
        ),
      },
    },
    ['version', 'initial', 'states'],
  ),
};
writeFileSync('dist/flow.schema.json', JSON.stringify(flowSchema, null, 2) + '\n');
