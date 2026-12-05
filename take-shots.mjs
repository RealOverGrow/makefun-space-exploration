// Serve game/ on localhost and take the four deterministic screenshots listed
// in shots.json. Run from ~/workspace/makefun so `playwright` resolves:
//   node take-shots.mjs <game-dir> <shots-out-dir>
// The game stages each scene itself (?shot=...&seed=1) and sets
// window.__shotReady once the frame is painted twice.
import { createServer } from 'node:http';
import { createReadStream, statSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(process.argv[2]);
const outDir = resolve(process.argv[3]);
const shots = JSON.parse(readFileSync(join(root, '..', 'shots.json'), 'utf8'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(root, normalize(p)));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
  try {
    const size = statSync(file).size;
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'content-length': size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
for (const s of shots) {
  await page.goto(`http://127.0.0.1:${port}/${s.query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
  await page.screenshot({ path: join(outDir, s.name), type: 'jpeg', quality: 85 });
  console.log('shot', s.name);
}
console.log('errors:', JSON.stringify(errors));
await browser.close();
server.close();
