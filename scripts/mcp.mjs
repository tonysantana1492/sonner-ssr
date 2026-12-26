import { agentTemplate, agentHandoff, parseAgent } from './agent.js';
import { createInterface } from 'node:readline';
import { parseFlow, flowPrompt } from './flow.js';
import { suggestFlow } from './designer.js';
import { parseNotification } from './json.js';
const object = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const flow = object({ flow: { type: 'object' } });
const tools = [
  {
    name: 'design_agent',
    description: 'Create a review, feedback, reply or team form for a human with a persistent Inbox.',
    inputSchema: object({ kind: { type: 'string', enum: ['approval', 'feedback', 'reply', 'form'] } }),
  },
  {
    name: 'implement_agent',
    description: 'Validate an interactive design and produce a complete handoff. Cannot authorize actions.',
    inputSchema: object({ design: { type: 'object' } }),
  },
  {
    name: 'design_flow',
    description: 'Draft a Sonner SSR flow from local templates. Edit the returned JSON before validating.',
    inputSchema: object({ description: { type: 'string' } }),
  },
  {
    name: 'validate_notification',
    description: 'Check a notification document including nested actions, URLs and SVG.',
    inputSchema: object({ notification: { type: 'object' } }),
  },
  { name: 'validate_flow', description: 'Check a complete flow and all transitions.', inputSchema: flow },
  {
    name: 'preview_flow',
    description:
      'Create a link that opens the flow in the public Studio. The design travels after the # of the address.',
    inputSchema: flow,
  },
  {
    name: 'implement_flow',
    description: 'Get implementation instructions with the exact validated flow.',
    inputSchema: flow,
  },
];
// Clients can send anything, whatever the schema says.
function verify({ properties }, args) {
  for (const [name, { type, enum: values }] of Object.entries(properties)) {
    const value = args?.[name];
    if (typeof value !== type || value === null || (values && !values.includes(value)))
      throw TypeError(
        name +
          ' is missing or has the wrong type. Expected ' +
          (values ? 'one of ' + values.join(', ') : (type === 'object' ? 'an ' : 'a ') + type),
      );
  }
}
function call(name, args) {
  const tool = tools.find((x) => x.name === name);
  if (!tool) throw Error('Unknown tool');
  verify(tool.inputSchema, args);
  if (name === 'design_agent') return agentTemplate(args.kind);
  if (name === 'implement_agent') return agentHandoff(parseAgent(args.design));
  if (name === 'design_flow') return suggestFlow(args.description);
  if (name === 'validate_notification') return parseNotification(args.notification);
  const valid = parseFlow(args.flow);
  if (name === 'validate_flow') return valid;
  if (name === 'implement_flow') return flowPrompt(valid);
  const link =
    'https://tonysantana1492.github.io/sonner-ssr/studio.html#playground?flow=' +
    encodeURIComponent(JSON.stringify(valid));
  if (link.length > 32000)
    throw RangeError(
      'This flow needs a link of more than 32,000 characters. Open the Studio and paste its JSON there.',
    );
  return link;
}
function response({ method, params }) {
  if (method === 'initialize')
    return {
      protocolVersion: '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'sonner-ssr', version: '2.6.0' },
    };
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools };
  if (method === 'tools/call') {
    try {
      const value = call(params.name, params.arguments);
      return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] };
    } catch (e) {
      return { isError: true, content: [{ type: 'text', text: e.message }] };
    }
  }
}
for await (const line of createInterface({ input: process.stdin })) {
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    console.log(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
    continue;
  }
  if (req?.id === undefined) continue;
  const result = response(req);
  console.log(
    JSON.stringify({
      jsonrpc: '2.0',
      id: req.id,
      ...(result ? { result } : { error: { code: -32601, message: 'Unknown method' } }),
    }),
  );
}
