/* The Expert of American checkers in a real page, iPhone size in Safari's engine and laptop size in Chrome:
     node tests/expert-ui.mjs [shots folder]        (ONLY=phone or ONLY=laptop; ROOT=<folder> tests another copy)
   1. no program runs until the level is picked  2. the program in the page plays what the measured player played
   3. a game by taps; other rule sets and levels never use it  4. it plays after a reload without internet
   5. when it can't load, the bar under the board says so, nobody plays for it, "Try again" and "Other level" work
   6. time: load and moves, in Chrome with the processor slowed 4 times */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const pw = createRequire(join(homedir(), '.claude/tools/package.json'))('playwright');
const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'), shots = process.argv[2];
const sheet = JSON.parse(readFileSync(join(ROOT, 'tests/expert-positions.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let down = false, noProgram = false;
const server = createServer(async (q, r) => {
  if (down) return q.socket.destroy();
  let p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/game/, ''); if (p.endsWith('/')) p += 'index.html';
  if (noProgram && p.endsWith('.wasm')) { r.writeHead(500); return r.end(); }
  try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL_ = `http://localhost:${server.address().port}/game/`;
let bad = 0;
const ok = (n, good, info) => { if (!good) bad++; console.log((good ? 'ok   ' : 'FAIL ') + n + (info === undefined ? '' : '  ' + JSON.stringify(info))); };
setTimeout(() => { console.log('FAIL out of time'); process.exit(3); }, 420000).unref();
const spy = () => { const Real = window.Worker; window.__made = []; window.__asked = []; window.Worker = class extends Real { constructor(u, o) { super(u, o); this.u = String(u); window.__made.push(this.u); } postMessage(m, t) { window.__asked.push({ u: this.u, load: !!m.load, t: performance.now() }); return super.postMessage(m, t); } }; };
const ply = p => p.evaluate(() => { const c = CkApp.cur(); return c ? c.st.moves.length : -1; });
/** My move: the middle one of the list, by the page's own square handler. Returns false when it isn't my turn. */
const tap = p => p.evaluate(async () => { const c = CkApp.cur(); if (!c || c.st.result) return 'over'; if (c.st.turn !== c.my || CkApp.ui.thinking || CkApp.ui.anim) return false; const ms = CkRules.legal(c.st), m = ms[ms.length >> 1]; CkApp.onSquare(m.path[0]); for (const s of m.path.slice(1)) { const n = c.st.moves.length; await new Promise(r => setTimeout(r, 60)); if (CkApp.cur().st.moves.length === n && !CkApp.ui.anim) CkApp.onSquare(s); } return true; });
async function play(p, more, ms) { const end = Date.now() + ms, from = await ply(p); while (Date.now() < end) { if (await tap(p) === 'over' || await ply(p) >= from + more) return true; await p.waitForTimeout(120); } return false; }
const expertMade = p => p.evaluate(() => window.__made.filter(u => u.includes('expert')).length);

for (const [name, engine, width, height] of [['phone', 'webkit', 393, 659], ['laptop', 'chromium', 1440, 900]]) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  down = noProgram = false;
  const b = await pw[engine].launch(), c = await b.newContext({ viewport: { width, height } }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(20000);
  const shot = async n => { if (shots) await p.screenshot({ path: join(shots, `ck-${n}-${name}.png`) }); };
  const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1);
  const setup = async variant => { await p.goto('about:blank'); await p.goto(URL_); const no = p.getByText('No thanks', { exact: true }); if (await no.isVisible().catch(() => false)) await no.click(); await p.click(`[data-st-card=${variant}]`); await p.waitForSelector('[data-start]'); await p.waitForTimeout(300); if (await no.isVisible().catch(() => false)) await no.click(); };
  // a computer that is still thinking must not save its game again after the wipe
  const wipe = () => p.evaluate(() => { localStorage.clear(); Storage.prototype.setItem = () => {}; });
  await c.addInitScript(spy);
  await setup('american'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(2500);
  ok(`${name}: the program does not run before the level is picked`, await expertMade(p) === 0);
  await p.click('[data-set=level] [data-v="4"]'); await p.click('[data-start]');
  ok(`${name}: Hard plays as before, without it`, await play(p, 2, 30000) && await expertMade(p) === 0);
  // another rule set keeps its Expert
  await wipe(); await setup('russian'); await p.click('[data-set=level] [data-v="5"]'); await p.click('[data-start]');
  ok(`${name}: Russian checkers keeps its own Expert`, await play(p, 2, 40000) && await expertMade(p) === 0);
  // the game
  await wipe(); await setup('american'); await p.click('[data-set=level] [data-v="5"]'); await p.waitForTimeout(500);
  ok(`${name}: it loads once the level is picked`, await expertMade(p) === 1); await shot('setup');
  await p.click('[data-start]');
  ok(`${name}: ten half-moves against the Expert by taps`, await play(p, 10, 90000)); await shot('game');
  const who = await p.evaluate(() => window.__asked.filter(x => !x.load && x.u.includes('expert')).length);
  ok(`${name}: every computer move came from it`, who >= Math.floor(await ply(p) / 2) && await p.evaluate(() => /Expert computer/.test(document.querySelector('#game').textContent)), { asked: who });
  // the answer sheet: a new engine for each position, as it was made
  const wrong = await p.evaluate(async rows => { let n = 0; for (const r of rows) { let w; const y = CkExpert.create(() => w = new Worker('js/expert-worker.js?v=2')); const a = await y.run(CkRules.newGame('american', { board: r.b, turn: r.t }), { depth: 11, seconds: 1e9, plain: true }); w.terminate(); if (!CkRules.samePath(a.move.path, r.p) || a.score !== r.s || a.nodes !== r.n) n++; } return n; }, sheet);
  ok(`${name}: same move, score and count as the measured player on ${sheet.length} positions`, wrong === 0, { wrong });
  // time: whole moves as the page asks for them, in the middle of games and in openings (where it looks twice)
  const time = (from, n) => p.evaluate(async ([rows, from, n]) => {
    let w; const x = CkExpert.create(() => w = new Worker('js/expert-worker.js?v=2')), t0 = performance.now(); await x.load(); const load = Math.round(performance.now() - t0), ms = [], nodes = [];
    for (const r of rows.slice(0, n)) { const st = CkRules.newGame('american', { board: r.b, turn: r.t }); st.ply = from; if (CkRules.legal(st).length < 2) continue; const t = performance.now(), a = await x.run(st); ms.push(performance.now() - t); nodes.push(a.nodes); }
    w.terminate(); const mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
    return { load, mean: mean(ms), worst: Math.round(Math.max(...ms)), positions: mean(nodes) };
  }, [sheet, from, n]);
  for (const [what, from] of [['middle', 40], ['opening', 2]]) { const t = await time(from, 12); ok(`${name}: ${what}, longest move under 2 s`, t.worst < 2000, t); }
  if (engine === 'chromium') {
    // this slows the page, not its workers: tests/expert-time.mjs has the whole browser slowed
    const page = await c.newCDPSession(p);
    await page.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t = await time(40, 12), o = await time(2, 8);
    ok(`${name}: page slowed 4 times: longest move under 2 s`, t.worst < 2000 && o.worst < 2000, { middle: t, opening: o });
    await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
  // no internet
  down = true; await p.goto(URL_ + '#play').catch(() => {}); await p.reload(); await p.waitForFunction(() => window.CkApp && CkApp.cur());
  ok(`${name}: two more half-moves after a reload without internet`, await play(p, 2, 40000)); down = false;
  // it can't load in the middle of a game
  await p.evaluate(async () => { for (const k of await caches.keys()) { const x = await caches.open(k); for (const r of await x.keys()) if (/marcher\.wasm/.test(r.url)) await x.delete(r); } });
  noProgram = true; await p.reload(); await p.waitForFunction(() => window.CkApp && CkApp.cur());
  for (let i = 0; i < 100 && !(await p.$('[data-act=tryagain]')); i++) { await tap(p); await p.waitForTimeout(150); }
  const before = await ply(p); await p.waitForTimeout(1500); await shot('failed');
  ok(`${name}: it can't load: the page says so and nobody plays for it`, /Expert could not load/.test(await p.textContent('#game')) && await ply(p) === before && await fits());
  noProgram = false; await p.click('[data-act=tryagain]');
  ok(`${name}: "Try again" goes on with the same game`, await play(p, 2, 40000) && !(await p.$('[data-act=tryagain]')));
  // a challenge game the Expert can't go on with is not the player's loss
  await wipe(); await setup('american'); await p.click('[data-set=level] [data-v="5"]'); await p.click('[data-set=side] [data-v=first]'); await p.evaluate(() => Profile.setChallenge(true)); await p.click('[data-start]'); await p.waitForTimeout(500);
  const chal = await p.evaluate(() => Profile.isChallenge('g'));
  noProgram = true; await p.evaluate(async () => { for (const k of await caches.keys()) { const x = await caches.open(k); for (const r of await x.keys()) if (/marcher\.wasm/.test(r.url)) await x.delete(r); } });
  await p.reload(); await p.waitForFunction(() => window.CkApp && CkApp.cur());
  for (let i = 0; i < 100 && !(await p.$('[data-act=otherlevel]')); i++) { await tap(p); await p.waitForTimeout(150); }
  await p.click('[data-act=otherlevel]'); await p.waitForTimeout(700);
  const after = await p.evaluate(() => ({ losses: Profile.stats().losses, asked: !!document.querySelector('.pf-dlg'), open: !!Profile.openGame('g') }));
  ok(`${name}: in a challenge game too: no question, no loss`, chal && !after.losses && !after.asked && !after.open, { chal, ...after });
  if (after.asked) await p.click('.pf-dlg [data-a="1"]');
  ok(`${name}: "Other level" goes back to the levels, without a loss`, await p.isVisible('[data-set=level] [data-v="4"]') && await p.evaluate(() => !/counted as a loss/.test(document.body.textContent)));
  // the page loaded again, and then the menu instead of the bar: still not a loss
  for (const kind of ['challenge', 'normal']) {
    noProgram = false; await wipe(); await setup('american'); await p.click('[data-set=level] [data-v="5"]'); await p.click('[data-set=side] [data-v=first]'); await p.evaluate(on => Profile.setChallenge(on), kind === 'challenge'); await p.click('[data-start]');
    const played = await play(p, 2, 40000);
    await p.evaluate(async () => { for (const k of await caches.keys()) { const x = await caches.open(k); for (const r of await x.keys()) if (/marcher\.wasm/.test(r.url)) await x.delete(r); } }); noProgram = true;
    for (let again = 0; again < 2; again++) {
      await p.reload(); await p.waitForFunction(() => window.CkApp && CkApp.cur());
      for (let i = 0; i < 100 && !(await p.$('[data-act=otherlevel]')); i++) { await tap(p); await p.waitForTimeout(150); }
    }
    const open = await p.evaluate(() => !!Profile.openGame('g')); await p.click('[data-act=menu]'); await p.waitForTimeout(300); await p.click('[data-m=new]'); await p.waitForTimeout(700);
    const asks = await p.evaluate(() => { const b = document.querySelector('.pf-dlg, .confirm-back'); return b ? b.textContent : ''; });
    if (await p.$('.pf-dlg')) await p.click('.pf-dlg [data-a="1"]'); else if (asks) await p.click('.confirm-back [data-c=yes]');
    await p.waitForTimeout(1500);
    const end = await p.evaluate(() => ({ losses: Profile.stats().losses, left: !!Profile.openGame('g') || !!CkApp.cur() }));
    ok(`${name}: stuck, reloaded, then the menu's New game (${kind} game): no loss`, played && open && !/loss/i.test(asks) && !end.losses && !end.left, { played, open, asks, ...end });
  }
  ok(`${name}: no page errors`, !errs.length, errs);
  await b.close();
}
server.closeAllConnections(); server.close();
console.log(bad ? `FAILED ${bad}` : 'PASS'); process.exitCode = bad ? 1 : 0;
