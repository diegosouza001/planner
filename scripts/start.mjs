// Production start (Docker image, Coolify): runs the API and the Next web app in one
// container. The API listens on 127.0.0.1:3000, reachable only from inside the container;
// Next listens on 0.0.0.0:${WEB_PORT:-3001}, the one port the proxy (Coolify/Traefik)
// talks to, and forwards /api to the API, so the session cookie stays same-origin.
// If either process exits, the other is stopped and the container exits with its code,
// so the restart policy brings both back together.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const API_PORT = '3000';
const WEB_PORT = process.env.WEB_PORT || '3001';

const children = [];
let stopping = false;

function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  // Give both a moment to close the database and connections cleanly.
  setTimeout(() => process.exit(code), 10_000).unref();
  Promise.all(children.map((c) => (c.exitCode === null ? new Promise((r) => c.once('exit', r)) : null)))
    .then(() => process.exit(code));
}

function run(name, args, env) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } });
  children.push(child);
  child.on('exit', (code, signal) => {
    if (!stopping) console.error(`[start] ${name} exited (${signal ?? code}); stopping the container.`);
    stopAll(code ?? 1);
  });
  return child;
}

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => stopAll(0));

run('api', ['server/index.js'], { PORT: API_PORT, BIND_ADDRESS: '127.0.0.1' });

// Next forwards /api to the server: starting it first would answer the first page
// loads with ECONNREFUSED while the server still runs its migrations.
const VERSION = `http://127.0.0.1:${API_PORT}/api/v1/version`;
let up = false;
for (let i = 0; i < 240 && !stopping; i++) {
  try {
    if ((await fetch(VERSION)).ok) { up = true; break; }
  } catch {
    // not listening yet
  }
  await sleep(500);
}
if (!up) {
  if (!stopping) console.error('[start] API did not answer on port 3000 within 120 s.');
  stopAll(1);
} else {
  // In the image web/ holds the standalone build (.next/standalone, see Dockerfile).
  run('web', [process.env.WEB_SERVER || 'web/server.js'],{ PORT: WEB_PORT, HOSTNAME: '0.0.0.0', NODE_ENV: 'production' });
}
