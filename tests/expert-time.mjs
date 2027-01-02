/* How long the Expert takes in Safari's engine and in Chrome: loading, and whole moves as the page asks for them.
     node tests/expert-time.mjs [chromium|webkit]
   Chrome's own slow-down does not reach workers, so GitHub runs this twice: as it is, and with the whole browser held to
   a quarter of one processor (expert-check.yml). "loop" is a fixed piece of work in a worker: it shows how slow it was. */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const pw = createRequire(join(homedir(), '.claude/tools/package.json'))('playwright'), ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const server = createServer(async (q, r) => { let p = q.url.split('?')[0]; if (p === '/') p = '/index.html'; try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const rows = JSON.parse(readFileSync(join(ROOT, 'tests/expert-positions.json'), 'utf8'));
for (const engine of process.argv[2] ? [process.argv[2]] : ['webkit', 'chromium']) {
  const b = await pw[engine].launch({ timeout: 120000 }), c = await b.newContext({ viewport: { width: 393, height: 659 }, serviceWorkers: 'block' }), p = await c.newPage();
  p.setDefaultTimeout(120000); await p.goto(`http://localhost:${server.address().port}/`, { timeout: 120000 }); await p.waitForFunction(() => window.CkExpert); await p.waitForTimeout(3000);
  const t = await p.evaluate(async rows => {
    const loop = await new Promise(ok => { const w = new Worker(URL.createObjectURL(new Blob(['const t=performance.now();let x=1;for(let i=0;i<3e8;i++)x=(Math.imul(x,31)+i)|0;postMessage([performance.now()-t,x])']))); w.onmessage = e => ok(Math.round(e.data[0])); });
    const x = CkExpert.create(() => new Worker('js/expert-worker.js?v=2')), t0 = performance.now(); await x.load(); const out = { loop, load: Math.round(performance.now() - t0) };
    for (const [what, ply, n] of [['middle', 40, 30], ['opening', 2, 12]]) {
      const ms = [], nodes = [];
      for (const r of rows) { const st = CkRules.newGame('american', { board: r.b, turn: r.t }); st.ply = ply; if (CkRules.legal(st).length < 2 || ms.length >= n) continue; const t = performance.now(), a = await x.run(st); ms.push(performance.now() - t); nodes.push(a.nodes); }
      nodes.sort((a, b) => a - b); const mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
      out[what] = { mean: mean(ms), worst: Math.round(Math.max(...ms)), positions: mean(nodes), median: nodes[nodes.length >> 1] };
    }
    return out;
  }, rows);
  const good = t.middle.worst < 2000 && t.opening.worst < 2000;
  console.log((good ? 'ok   ' : 'FAIL ') + engine + ': ms, longest move under 2 s  ' + JSON.stringify(t)); if (!good) process.exitCode = 1;
  await b.close();
}
server.closeAllConnections(); server.close();
