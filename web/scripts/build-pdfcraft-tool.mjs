// Builds PDFCraft (github.com/PDFCraftTool/pdfcraft, AGPL-3.0) into public/tools/pdfcraft-tool/.
// Its release zip is exported for the site root (/_next/..., /pt/...), which would clash with
// this app, so the static export is built from source under our path instead. The source is
// pinned by commit (git checks every object against it); a build already present at the pinned
// commit is skipped. Needs git and ~2 GB free; the first build takes several minutes.
// Run with `npm run tools:pdfcraft-tool`. To update, change COMMIT here.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'https://github.com/PDFCraftTool/pdfcraft.git';
const COMMIT = '599f9f98627ed00df0c9d4763a4831455d417869'; // v2026.12.01-599f9f9
const SLUG = 'pdfcraft-tool';

const dir = fileURLToPath(new URL(`../public/tools/${SLUG}/`, import.meta.url));
const marker = join(dir, '.version');
if (existsSync(marker) && readFileSync(marker, 'utf8').trim() === COMMIT) {
  console.log(`tools: ${SLUG} already at ${COMMIT.slice(0, 7)}`);
  process.exit(0);
}

const work = join(tmpdir(), `planner-${SLUG}`);
// npm is a .cmd on Windows, which needs a shell; under `npm run`, call its JS entry directly.
const run = (cmd, args, env = {}) => {
  const opts = { cwd: work, stdio: 'inherit', env: { ...process.env, ...env } };
  if (cmd !== 'npm') return execFileSync(cmd, args, opts);
  if (process.env.npm_execpath) return execFileSync(process.execPath, [process.env.npm_execpath, ...args], opts);
  return execFileSync(cmd, args, { ...opts, shell: process.platform === 'win32' });
};

try {
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  console.log(`tools: ${SLUG} fetching ${COMMIT.slice(0, 7)}…`);
  run('git', ['init', '-q']);
  run('git', ['fetch', '-q', '--depth', '1', REPO, COMMIT]);
  run('git', ['-c', 'advice.detachedHead=false', 'checkout', '-q', 'FETCH_HEAD']);

  // Same steps as upstream's Dockerfile: no install scripts, then build (postbuild runs).
  console.log(`tools: ${SLUG} installing…`);
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
  console.log(`tools: ${SLUG} building…`);
  run('npm', ['run', 'build'], {
    BASE_PATH: `/tools/${SLUG}`,
    APP_VERSION: `v2026.12.01-${COMMIT.slice(0, 7)}`,
    DISABLE_UPDATE_CHECK: 'true',
    NEXT_TELEMETRY_DISABLED: '1',
  });

  const out = join(work, 'out');
  if (!existsSync(join(out, 'index.html'))) throw new Error('no out/index.html after build');
  rmSync(dir, { recursive: true, force: true });
  cpSync(out, dir, { recursive: true });
  cpSync(join(work, 'LICENSE'), join(dir, 'LICENSE'));
  writeFileSync(marker, `${COMMIT}\n`);
  console.log(`tools: ${SLUG} ok`);
} catch (e) {
  console.error(`tools: ${SLUG} failed: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
