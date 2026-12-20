// Local Studio only. The model can request a named tool, never a path or shell command.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { agentTemplate, parseAgent } from 'sonner-ssr/agent';

const model = process.env.SONNER_DESIGN_MODEL || 'qwen3-vl-2b';
async function infer(messages, properties, maxTokens = 220) {
  const endpoint = new URL(process.env.SONNER_VISION_URL);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) ||
    !['http:', 'https:'].includes(endpoint.protocol)
  )
    throw Error('Local inference required');
  const res = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.SONNER_VISION_TOKEN && { Authorization: 'Bearer ' + process.env.SONNER_VISION_TOKEN }),
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: maxTokens,
      messages,
      response_format: properties
        ? {
            type: 'json_schema',
            json_schema: {
              name: 'agent',
              schema: { type: 'object', properties, required: Object.keys(properties), additionalProperties: false },
            },
          }
        : undefined,
    }),
  });
  if (!res.ok) throw Error('Local model unavailable');
  const result = await res.json(),
    choice = result.choices?.[0];
  if (!properties && choice?.message?.content) {
    const raw = choice.message.content.trim();
    const text =
      choice.finish_reason === 'length' || raw.length > 2200
        ? raw.slice(0, 2200) + '\n… Respuesta parcial. Pide una versión más breve.'
        : raw;
    return { output: { text }, tokens: result.usage?.completion_tokens };
  }
  if (!choice?.message?.content || choice.finish_reason === 'length') throw Error('Incomplete agent turn');
  return { output: JSON.parse(choice.message.content), tokens: result.usage?.completion_tokens };
}

const tools = ['answer', 'measure_web', 'inspect_package', 'save_note', 'unavailable'];
const routing = `Classify the user's request. Return one tool only.
answer: write, translate, summarize, explain, brainstorm, calculate, answer questions or draft code using just the supplied text. Default for conversation.
measure_web: measure actual web.js Web Component bundle size, gzip, Brotli.
inspect_package: read installed Sonner SSR package.json for version, dependencies, exports, or package metadata.
save_note: explicitly create or save a NEW local plain text note. A request to draft text alone is answer.
unavailable: requires other actions like executing commands, sending email, accessing personal files, editing existing files, browsing or external services.
Examples: "Redacta un email" -> answer. "Envía el email" -> unavailable. "Guarda una nota" -> save_note. "¿Qué versión de Sonner SSR está instalada?" -> inspect_package. "Mide web.js" -> measure_web.`;
async function compose(task, note) {
  const result = await infer(
    [
      {
        role: 'system',
        content: `Answer the user in their language, concisely, in plain text. ${note ? 'Return only the content of the requested note. Do not mention the save action.' : 'You can only respond with text. Never claim to have performed external actions. If unclear, ask for clarification.'} Limit the text to ${note ? 260 : 1200} characters.`,
      },
      { role: 'user', content: task },
    ],
    note ? { text: { type: 'string' } } : null,
    note ? 320 : 480,
  );
  const text = result.output.text?.trim();
  if (!text || text.length > (note ? 340 : 2400)) throw Error('Please request a shorter response.');
  return { text, tokens: result.tokens };
}
export async function planTask(task) {
  if (typeof task !== 'string' || !task.trim() || task.length > 2400) throw Error('Enter a task (1–2400 characters).');
  task = task.trim();
  const messages = [
    { role: 'system', content: routing },
    { role: 'user', content: task },
  ];
  const plan = await infer(messages, { tool: { type: 'string', enum: tools } }, 48);
  const { tool } = plan.output;
  if (!tools.includes(tool)) throw Error('Unsupported tool');
  const trace = { model, tool, turns: [plan.tokens], executions: 0 };
  let question = '',
    message = '',
    answer = '',
    note = '',
    filename = '';
  switch (tool) {
    case 'answer': {
      const reply = await compose(task, false);
      answer = reply.text;
      trace.turns.push(reply.tokens);
      break;
    }
    case 'unavailable':
      answer =
        'No puedo ejecutar esa acción aquí. Puedo trabajar con el texto que pegues, consultar los datos del paquete, medir web.js o guardar una nota local nueva.';
      break;
    case 'measure_web':
      question = '¿Puedo medir cuánto ocupa web.js con gzip y Brotli?';
      message = 'Leeré web.js y compararé los tamaños en memoria. El archivo se queda en tu equipo.';
      break;
    case 'inspect_package':
      question = '¿Puedo consultar el paquete local de Sonner SSR?';
      message = 'Leeré la versión, las dependencias y las rutas públicas de package.json. No modificaré archivos.';
      break;
    case 'save_note': {
      const draft = await compose(task, true);
      note = draft.text;
      trace.turns.push(draft.tokens);
      filename = crypto.randomUUID() + '.txt';
      question = '¿Guardo esta nota en tu equipo?';
      message = 'Archivo nuevo en ~/Sonner-Studio/' + filename + '\n\n' + note;
      break;
    }
  }
  const title = tool === 'unavailable' ? 'Acción no disponible' : tool === 'answer' ? 'Respuesta de Qwen' : question;
  const design = parseAgent({
    ...agentTemplate(),
    app: 'Local · IA',
    sender: model,
    category: 'Asistente',
    title,
    message: message || title,
    fields: [],
    accept: 'Aprobar',
    decline: 'Rechazar',
    running: 'Procesando la solicitud…',
    success: answer ? title : tool === 'save_note' ? 'Nota guardada' : 'Análisis completado',
    failure: 'No se completó la tarea',
    retry: 'Volver a revisar',
    cancelled: 'Solicitud rechazada',
  });
  return {
    design,
    trace,
    answer,
    task,
    async run(job) {
      const start = job.snapshot();
      if (answer || start.state !== 'running' || start.seq === trace.lastSeq) throw Error('Missing approval');
      trace.lastSeq = start.seq;
      const stillRunning = () => job.snapshot().state === 'running';
      try {
        trace.executions++;
        if (tool === 'save_note') {
          const dir = join(homedir(), 'Sonner-Studio');
          await mkdir(dir, { recursive: true, mode: 0o700 });
          if (!stillRunning()) return;
          await writeFile(join(dir, filename), note, { flag: 'wx', mode: 0o600 });
          if (stillRunning()) job.complete('~/Sonner-Studio/' + filename + '\n\n' + note);
          return;
        }
        if (tool === 'inspect_package') {
          const pkg = JSON.parse(
            typeof studioPackage === 'undefined'
              ? await readFile(new URL('../package.json', import.meta.url), 'utf8')
              : studioPackage,
          );
          const data = {
            name: pkg.name,
            version: pkg.version,
            dependencies: Object.keys(pkg.dependencies ?? {}),
            peers: pkg.peerDependencies,
            exports: Object.keys(pkg.exports),
          };
          if (!stillRunning()) return;
          job.progress(50);
          const peers = Object.entries(data.peers ?? {}).map(
            ([name, v]) => name + ' ' + v + (pkg.peerDependenciesMeta?.[name]?.optional ? ' (opcional)' : ''),
          );
          job.complete(
            data.name +
              '@' +
              data.version +
              ' · ' +
              data.exports.length +
              ' rutas públicas\nDependencias directas: ' +
              (data.dependencies.join(', ') || 'ninguna') +
              '\nPeers: ' +
              peers.join(', ') +
              '\n' +
              data.exports.join(' · '),
          );
          return;
        }
        if (tool !== 'measure_web') throw Error('Unsupported action');
        const file =
          typeof studioBundle === 'undefined'
            ? await readFile(new URL('../dist/web.js', import.meta.url))
            : Buffer.from(studioBundle['web.js'], 'base64');
        const bytes = {
          original: file.length,
          gzip: gzipSync(file, { level: 9 }).length,
          Brotli: brotliCompressSync(file).length,
        };
        if (!stillRunning()) return;
        trace.bytes = bytes;
        job.progress(60);
        const answer = await infer(
          [
            { role: 'system', content: 'Use the measurement tool result to select the smallest transfer format.' },
            { role: 'user', content: task },
            { role: 'assistant', content: JSON.stringify(plan.output) },
            {
              role: 'user',
              content:
                'Aprobado. Resultado real de measure_web en bytes: ' +
                JSON.stringify(Object.entries(bytes).sort((a, b) => a[1] - b[1])) +
                '. Datos de menor a mayor. Recomienda el formato más pequeño.',
            },
          ],
          { format: { type: 'string', enum: Object.keys(bytes) } },
        );
        if (!stillRunning()) return;
        const { format } = answer.output;
        if (bytes[format] !== Math.min(...Object.values(bytes)))
          throw Error('Model returned an invalid recommendation');
        const reason =
          'Reduce el tamaño un ' +
          ((1 - bytes[format] / bytes.original) * 100).toFixed(1).replace('.', ',') +
          ' % frente al original.';
        trace.turns.push(answer.tokens);
        trace.recommendation = format;
        job.complete(
          'Original: ' +
            bytes.original +
            ' B · gzip: ' +
            bytes.gzip +
            ' B · Brotli: ' +
            bytes.Brotli +
            ' B\nRecomendación: ' +
            format +
            ' — ' +
            reason,
        );
      } catch (e) {
        if (stillRunning()) job.fail();
        console.error('Local audit failed:', e.message);
      }
    },
  };
}
