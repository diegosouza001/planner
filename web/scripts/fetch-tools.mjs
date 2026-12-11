// Downloads the web builds of the office tools (lib/tools.ts) into public/tools/<slug>/.
// Each release zip is pinned by version and checked against its SHA-256 before it is
// unpacked; a tool already present at its pinned version is skipped. Runs before
// `dev` and `build`. To update a tool, change its version and hash here.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = {
  pdfcraft: ['0.23.2', 'b5e754838b000e4ad1633cfe9f73b268a3a1dc905ffcfbfdbadd530c9358dedb'],
  wordcraft: ['0.21.0', '56bb1f196094694004d5439115df44375d40f852d810f1506e2b443fa4451b3f'],
  gridcraft: ['0.20.0', '0ae1cc078775c692fcdb1f034367024d56f41cd143d9e47086f1b63796f07e4e'],
  deckcraft: ['0.20.0', '43df09982a8472b7abf3519b9018c049f3b5024e77f7983ed7fd9644860e0551'],
};

const root = fileURLToPath(new URL('../public/tools/', import.meta.url));
mkdirSync(root, { recursive: true });

function unzip(zip, into) {
  // bsdtar (Windows, macOS) reads zip; GNU tar on Linux does not, so fall back to unzip.
  try {
    execFileSync('tar', ['-xf', zip, '-C', into], { stdio: 'ignore' });
  } catch {
    execFileSync('unzip', ['-q', zip, '-d', into], { stdio: 'ignore' });
  }
}

let failed = false;
for (const [slug, [version, sha256]] of Object.entries(TOOLS)) {
  const dir = join(root, slug);
  const marker = join(dir, '.version');
  if (existsSync(marker) && readFileSync(marker, 'utf8').trim() === version) continue;

  const name = `${slug}-web-${version}`;
  const url = `https://github.com/storytold/${slug}/releases/download/v${version}/${name}.zip`;
  process.stdout.write(`tools: ${slug} ${version}… `);
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    const got = createHash('sha256').update(bytes).digest('hex');
    if (got !== sha256) throw new Error(`SHA-256 differs (${got})`);

    const work = join(tmpdir(), `planner-tools-${slug}-${process.pid}`);
    rmSync(work, { recursive: true, force: true });
    mkdirSync(work, { recursive: true });
    const zip = join(work, `${name}.zip`);
    writeFileSync(zip, bytes);
    unzip(zip, work);
    const unpacked = join(work, name);
    if (!existsSync(join(unpacked, 'index.html'))) throw new Error(`no index.html in ${readdirSync(work).join(', ')}`);

    rmSync(dir, { recursive: true, force: true });
    renameSync(unpacked, dir);
    writeFileSync(marker, `${version}\n`);
    rmSync(work, { recursive: true, force: true });
    console.log('ok');
  } catch (e) {
    failed = true;
    console.log(`failed: ${e.message}`);
  }
}
// A missing tool only breaks its own tab: the planner still starts.
if (failed) console.warn('tools: some office tools are missing; run `npm run tools` again.');
