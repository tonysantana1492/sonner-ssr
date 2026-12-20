// Local-only Studio with an installed llama.cpp vision model.
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const dir = process.env.SONNER_MODEL_DIR || join(homedir(), '.cache', 'sonner-ssr');
const port = Number(process.env.SONNER_MODEL_PORT || 3288);
const endpoint = 'http://127.0.0.1:' + port;
const token = crypto.randomUUID();
const model = spawn(
  process.env.LLAMA_SERVER || join(dir, 'llama-b13526', 'llama-server'),
  [
    '-m',
    join(dir, 'model.gguf'),
    '--mmproj',
    join(dir, 'mmproj-model.gguf'),
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--ctx-size',
    '4096',
    '--parallel',
    '1',
    '--alias',
    'qwen3-vl-2b',
    '--no-webui',
    '-t',
    '6',
  ],
  { stdio: 'inherit', env: { PATH: process.env.PATH, HOME: homedir(), LLAMA_API_KEY: token } },
);
let studio,
  stopping = false;
function stop() {
  stopping = true;
  if (studio?.exitCode === null) studio.kill();
  if (model.exitCode === null) model.kill();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
function watch(child) {
  child.on('error', (e) => {
    console.error(e.message);
    process.exitCode = 1;
    stop();
  });
  child.once('exit', (code) => {
    if (!stopping) {
      process.exitCode = code ?? 1;
      stop();
    }
  });
}
watch(model);
for (let i = 0; i < 120 && !stopping; i++) {
  await sleep(500);
  try {
    const status = await fetch(endpoint + '/health', { signal: AbortSignal.timeout(1000) });
    if (!status.ok) continue;
    const models = await fetch(endpoint + '/v1/models', {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(1000),
    });
    if (!models.ok || stopping) break;
    studio = spawn(process.execPath, ['build/flow-studio.mjs'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        SONNER_DESIGN_URL: '',
        SONNER_VISION_URL: endpoint + '/v1/chat/completions',
        SONNER_VISION_TOKEN: token,
        SONNER_DESIGN_MODEL: 'qwen3-vl-2b',
      },
    });
    watch(studio);
    break;
  } catch {}
}
if (!studio && !stopping) {
  stop();
  throw Error('Local model unavailable. Check model files and port.');
}
