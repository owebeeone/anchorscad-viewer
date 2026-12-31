import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import { once } from 'node:events';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { launchPorts } from '../../src/v2/debug/launchConfig.ts';
import { debugPlugin } from '../../vite.debug.ts';

const root = resolve(import.meta.dirname, '../..');
const libs = resolve(root, process.env.ANCHORSCAD_LIBS || '../../chopstitch-wz');
const ports = launchPorts(process.env);
const bridge = join(libs, 'glial-assistance-mcp');
const { provision } = await import(pathToFileURL(join(bridge, 'src/provision.ts')).href);
const executable = join(libs, 'glade/node/target/debug', process.platform === 'win32' ? 'glade-node.exe' : 'glade-node');
const schema = join(libs, 'taut/corpus/glade.ir.json');
const url = `http://127.0.0.1:${ports.ui}`;
const endpoint = `${url}/__assistance/config`;
const args = [join(bridge, 'node_modules/tsx/dist/cli.mjs'), '--tsconfig', join(bridge, 'tsconfig.json'), join(bridge, 'src/cli.ts'), endpoint, schema];
for (const file of [executable, schema, args[0], args[2], args[3]]) { await access(file); }

const runtime = await mkdtemp(join(tmpdir(), 'anchorscad-debug-'));
const home = join(runtime, 'home');
const declaration = join(runtime, 'assistance.glade');
const config = join(runtime, 'config.json');
const http = createHttpServer();
let node, server;
let stop;
const stopped = new Promise(resolveStop => { stop = resolveStop; });
// A terminal and its package runner may both forward the same interrupt.
process.on('SIGTERM', stop);
process.on('SIGINT', stop);

try {
  const data = provision(randomUUID(), `ws://127.0.0.1:${ports.glade}`);
  await mkdir(home);
  await writeFile(declaration, data.declaration);
  await writeFile(config, JSON.stringify({ ...data, grantDurationMs: 28_800_000 }));
  server = await createServer({
    root, mode: 'anchorscad-debug', plugins: [await debugPlugin(libs, config)],
    server: { middlewareMode: true, hmr: { server: http }, port: ports.ui, cors: false },
  });
  node = spawn(executable, ['--profile', 'local', '--name', 'anchorscad-debug', '--app', declaration, String(ports.glade), join(runtime, 'store')], {
    env: { ...process.env, GLADE_HOME: home, GLADE_NODE_ASSEMBLED: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  node.once('error', stop);
  node.once('exit', () => stop(Error('Glade stopped')));
  const ready = new Promise(resolveReady => {
    let output = '';
    function listen(chunk) {
      output += chunk.toString();
      if (output.includes(`listening ${ports.glade}`)) {
        node.stdout.off('data', listen);
        resolveReady(true);
      }
    }
    node.stdout.on('data', listen);
  });
  const timeout = setTimeout(() => stop(Error('Glade startup timed out')), 30_000);
  const started = await Promise.race([ready, stopped]);
  clearTimeout(timeout);
  if (started === true) {
    http.on('request', server.middlewares);
    http.listen(ports.ui, '127.0.0.1');
    await once(http, 'listening');
    console.log(`Viewer: ${url}/v2/\nAssistance config: ${endpoint}\nNamespace: ${data.namespace}\nMCP wire schema: ${schema}`);
    console.log('MCP stdio:', JSON.stringify({ command: process.execPath, args }));
  }
  const reason = await stopped;
  if (reason instanceof Error) { throw reason; }
} finally {
  if (node?.pid && node.exitCode === null && !node.signalCode) {
    const exited = once(node, 'exit');
    node.kill();
    await exited;
  }
  http.close();
  http.closeAllConnections();
  await server?.close();
  await rm(runtime, { recursive: true, force: true });
}
