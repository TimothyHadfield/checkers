/* Does Marcher run in a real web page? Experiment only, for GitHub Actions: see docs/marcher-plan.md.
     node tests/marcher-page.mjs <positions.json> <playwright dir> <engine dir>
   Chromium and WebKit (Safari's engine), in a Web Worker: the same positions, 11 moves deep, must give the same score and
   the same number of searched positions as in node (new engine for each position). */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const [, , posFile, pwDir, dir] = process.argv;
const pw = createRequire(path.resolve(pwDir, 'x.js'))('playwright');
const WORKER = `importScripts('/marcher.js');
onmessage = async e => { try {
  const out = [], t0 = performance.now(); await createMarcher({ locateFile: p => '/' + p }); const load = performance.now() - t0;
  for (const t of e.data) {
    const M = await createMarcher({ locateFile: p => '/' + p }), k = t.m.map(BigInt), s = performance.now();
    M._wasm_search(k[0], k[1], k[2], k[3], t.p, 1e9, 11, -1);
    const ms = performance.now() - s, at = M._wasm_result_ptr() >> 2, r = M.HEAP32.slice(at, at + 12);
    out.push({ ms, score: r[2], nodes: (r[6] >>> 0) * 4294967296 + (r[5] >>> 0) });
  }
  postMessage({ type: 'done', load, out });
} catch (x) { postMessage({ type: 'done', error: String(x) }); } };`;
const TYPES = { '/marcher.js': 'text/javascript', '/marcher.wasm': 'application/wasm' };
const server = createServer((q, s) => {
  const name = q.url.split('?')[0];
  if (name === '/') return s.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>t</title>');
  if (name === '/w.js') return s.writeHead(200, { 'content-type': 'text/javascript' }).end(WORKER);
  if (!TYPES[name]) return s.writeHead(404).end();
  s.writeHead(200, { 'content-type': TYPES[name] }).end(readFileSync(path.join(dir, name.slice(1))));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`, list = JSON.parse(readFileSync(posFile, 'utf8'));
for (const kind of ['chromium', 'webkit']) {
  const b = await pw[kind].launch(), page = await b.newPage();
  await page.goto(url);
  const r = await page.evaluate(ps => new Promise((ok, no) => {
    const w = new Worker('/w.js');
    w.onmessage = e => { if (e.data.type === 'done') ok(e.data); }; w.onerror = e => no(new Error('worker: ' + e.message)); w.postMessage(ps);
  }), list);
  await b.close();
  if (r.error) { console.log(`FAIL ${kind}: ${r.error}`); process.exitCode = 1; continue; }
  const same = r.out.filter((x, i) => x.score === list[i].score && x.nodes === list[i].nodes).length;
  const ms = r.out.reduce((a, x) => a + x.ms, 0), nodes = r.out.reduce((a, x) => a + x.nodes, 0);
  console.log(`${kind}: load ${r.load.toFixed(0)} ms; ${same} of ${list.length} positions equal to node; ${(nodes / ms / 1000).toFixed(2)} million positions a second`);
  if (same !== list.length) { console.log('FAIL ' + kind + ' differs'); process.exitCode = 1; }
}
server.close();
