// Starts the API server (port 3000) and, once it answers, Next (port 3001).
// --lan makes the web app reachable from other devices (the tablet) on the same network.
import { type ChildProcess, spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('.', import.meta.url));
const host = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';
const API = 'http://127.0.0.1:3000/api/v1/version';

const children: ChildProcess[] = [];

function track(child: ChildProcess) {
  children.push(child);
  child.on('exit', (code) => {
    for (const other of children) other.kill();
    process.exit(code ?? 0);
  });
}

track(spawn(process.execPath, ['--import', 'dotenv/config', 'server/index.js'], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  stdio: 'inherit',
}));

// Next proxies /api to the server: starting it first sends the first page
// loads into ECONNREFUSED while the server still runs its migrations.
async function waitForApi() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(API)).ok) return;
    } catch {
      // not listening yet
    }
    await sleep(500);
  }
  console.error('API did not answer on port 3000 within 60 s.');
  for (const child of children) child.kill();
  process.exit(1);
}

await waitForApi();
track(spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', '3001', '-H', host], {
  cwd: web,
  stdio: 'inherit',
}));
