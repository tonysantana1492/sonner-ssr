export const templates = {
  release: {
    version: 1,
    type: 'success',
    appearance: { preset: 'compact', position: 'top-center' },
    content: [
      { kind: 'title', text: 'Hello {{name}}' },
      {
        kind: 'icon',
        svg: '<svg viewBox="0 0 24 24"><path d="M0 0 L20 20" stroke="red"/>' + ' '.repeat(2400) + '</svg>',
      },
    ],
    expanded: [{ kind: 'actions', items: [{ type: 'copy', value: '{{name}}', label: 'Copy' }] }],
    behavior: { sticky: true },
  },
};
