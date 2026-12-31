// The first screen (a picture card per rule set, one Continue bar), headless iPhone WebKit + laptop Chrome.
//   node tests/start-ui.mjs [shotDir]     SITE_ROOT=<other checkout> tests that one; ONLY=phone|laptop runs one of them
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(process.env.SITE_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..')), SHOTS = process.argv[2];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const pw = createRequire(join(homedir(), '.claude/tools/package.json'))('playwright');
const RULES = { american: 'American', international: 'International', russian: 'Russian', brazilian: 'Brazilian', casual: 'Casual' };
// online.js without the network: a room this phone is still in comes back on resume() (unless ?gone), an invite is read from ?join=
const ROOM = `export function createOnline() { let f = () => {}; return { on: (k, g) => { if (k === 'change') f = g; }, leave: async () => {}, start: async () => ({ ok: true }), setSeat: async () => ({ ok: true }), noTakeover() {},
  resume: async () => { if (sessionStorage.gone) return false; f({ status: 'lobby', code: '42', isHost: true, mySeat: 0, seats: [{ kind: 'human', name: 'Ann', online: true }, { kind: 'empty' }], options: { variant: 'russian', level: 3, swap: 0 } }); return true; } }; }
export function findPlayers() {}
export function readInvite() { return /[?&]join=/.test(location.search) ? { code: '77', made: 5 } : null; }
export function shareInvite() {}`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

for (const [name, engine, viewport] of [['phone', 'webkit', { width: 393, height: 659 }], ['laptop', 'chromium', { width: 1280, height: 800 }]]) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  test(name, { timeout: 240000 }, async (t) => {
    const srv = http.createServer(async (q, r) => {
      const p = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html');
      if (p === '/js/online.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); r.end(ROOM); return; }
      try { const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    t.after(() => { srv.closeAllConnections(); srv.close(); });
    const browser = await pw[engine].launch(); t.after(() => browser.close());
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce', ...(name === 'phone' ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    await ctx.addInitScript(() => { try { localStorage.setItem('coach-offer:ck-first', 'true'); if (!localStorage.getItem('checkers:v1')) localStorage.setItem('checkers:v1', JSON.stringify({ settings: { level: 0, side: 'first' } })); } catch (e) { /* no storage */ } });
    await ctx.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
    const p = await ctx.newPage(), errs = [], URL0 = `http://127.0.0.1:${srv.address().port}/`;
    p.setDefaultTimeout(6000); p.on('pageerror', (e) => errs.push(e.message));
    const wait = (ms) => p.waitForTimeout(ms);
    const shot = async (n) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${n}-${name}.png`) }); };
    const open = async (h = '') => { await p.goto('about:blank'); await p.goto(URL0 + h); await p.waitForFunction(() => window.CkApp); await wait(400); const no = p.getByText('No thanks', { exact: true }); if (await no.isVisible().catch(() => false)) { await no.click(); await wait(200); } };
    const cards = () => p.locator('[data-st-card]:visible').count();
    const saved = () => p.evaluate(() => { const g = JSON.parse(localStorage['checkers:v1']).game; return g ? { id: g.started, v: g.st.variant, n: g.st.moves.length, turn: g.st.turn, my: g.my } : null; });
    const games = () => p.evaluate(() => Profile.stats().games);
    const inGame = () => p.locator('.board[data-board="play"]').isVisible();
    const back = async () => { await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await wait(400); };
    const picked = () => p.evaluate(() => { const b = document.querySelector('#v-play .vgrid [aria-pressed="true"] b'); return b ? b.textContent : ''; });
    const yes = '.confirm-back [data-c="yes"], .pf-ask [data-a="1"]', no = '.confirm-back [data-c="no"], .pf-ask [data-a="0"]', asks = () => p.locator('.confirm-back, .pf-ask').count();
    const move = () => p.evaluate(() => { const c = CkApp.cur(), m = CkRules.legal(c.st)[0]; CkApp.onSquare(m.path[0]); m.path.slice(1).forEach((x) => CkApp.onSquare(x)); });
    const myTurn = () => p.waitForFunction(() => { const c = CkApp.cur(); return c && c.st.turn === c.my && !CkApp.ui.thinking && !CkApp.ui.anim; }, null, { timeout: 15000 });

    await t.test('opening the site shows the six rule cards on one screen', async () => {
      await open(); assert.equal(await cards(), 6);
      const s = await p.evaluate(() => { const e = document.querySelector('#start'), nav = document.querySelector('#tabs').getBoundingClientRect(), foot = document.querySelector('.st-foot').getBoundingClientRect().bottom; return { scroll: e.scrollHeight - e.clientHeight, page: document.documentElement.scrollWidth - innerWidth, foot, bar: nav.top > 100 ? nav.top : innerHeight, low: Math.min(...[...document.querySelectorAll('.st-card')].map((c) => c.offsetHeight)) }; });
      assert.ok(s.scroll <= 0 && s.page <= 0 && s.foot <= s.bar && s.low >= (name === 'phone' ? 140 : 280), JSON.stringify(s));
      assert.equal(await p.locator('[data-st-go]').count(), 0, 'nothing to continue yet');
      assert.equal(await p.locator('a[href="../"]:visible').count(), 1, 'the Hub icon');
    });
    for (const id of Object.keys(RULES)) await t.test(`${RULES[id]}: its card opens the setup with those rules; back leads to the cards`, async () => {
      assert.match(await p.locator(`[data-st-card="${id}"]`).innerText(), new RegExp('^' + RULES[id]));
      await p.click(`[data-st-card="${id}"]`); await p.waitForSelector('[data-start]'); assert.equal(await picked(), RULES[id]); assert.equal(await cards(), 0);
      const top = await p.evaluate(() => { const r = [...document.querySelectorAll('.setup .hero .st-back, .setup .hero h1, .setup .hero button')].filter((e) => e.offsetWidth > 2).map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.getBoundingClientRect().left, Math.max(e.getBoundingClientRect().right, g.getBoundingClientRect().right)]; }).sort((a, b) => a[0] - b[0]); return r.length > 2 && r.every((x, i) => x[1] <= (r[i + 1] || [innerWidth])[0]); });
      assert.ok(top, 'the back arrow, the name and the buttons fit side by side');
      if (id === 'russian') { // the browser's Back, then the arrow; a reload stays in the setup
        await p.reload(); await p.waitForSelector('[data-start]'); assert.equal(await picked(), RULES[id], 'reloaded in the setup'); await shot('setup'); await back();
      } else { await p.click('.st-back:visible'); await wait(200); }
      assert.equal(await cards(), 6);
    });
    await t.test('More rules opens the sheet with the other four; a pick opens the setup, Close and Back keep the cards', async () => {
      const names = async () => p.locator('#sheet [data-variant] b').allInnerTexts();
      await p.click('[data-st-card="more"]'); assert.deepEqual(await names(), ['Pool', 'Italian', 'Spanish', 'Kings fly']); await shot('more');
      await p.click('#sheet [data-close]'); await wait(300); assert.equal(await cards(), 6);
      await p.click('[data-st-card="more"]'); await wait(100); await back(); assert.equal(await p.locator('#sheet').count(), 0); assert.equal(await cards(), 6);
      await p.click('[data-st-card="more"]'); await p.click('#sheet [data-variant="italian"]'); await wait(300); assert.equal(await picked(), 'Italian'); assert.equal(await cards(), 0);
      await back(); assert.equal(await cards(), 6);
    });
    await t.test('"?" opens those rules and doesn’t start them', async () => {
      assert.equal(await p.locator('[data-st-rules]').count(), 5);
      for (const [id, re] of [['american', /American/], ['russian', /Russian draughts/], ['casual', /Casual/]]) {
        await p.click(`[data-st-rules="${id}"]`); await p.waitForSelector('.coach-rules'); await wait(200); assert.match(await p.locator('.coach-rules').innerText(), re);
        if (id === 'russian') await back(); else await p.click('.coach-x');
        await wait(300); assert.equal(await p.locator('.coach-rules').count(), 0); assert.equal(await cards(), 6);
      }
    });
    let g = null;
    await t.test('a game started from a card survives a reload in the middle', async () => {
      await p.click('[data-st-card="russian"]'); await p.click('[data-start]'); await wait(300); assert.ok(await inGame());
      await move(); await wait(300); await myTurn(); g = await saved(); assert.deepEqual([g.v, g.n], ['russian', 2]);
      await p.reload(); await p.waitForFunction(() => window.CkApp); await wait(400);
      assert.ok(await inGame(), 'straight back in the game'); assert.equal(await cards(), 0); assert.deepEqual(await saved(), g);
    });
    await t.test('Back shows the cards, the computer waits, Continue returns to the same game', async () => {
      await back(); assert.equal(await cards(), 6); await shot('continue');
      assert.match(await p.locator('[data-st-go]').innerText(), /Continue\s+Russian · vs .+ · Move 2 · Your turn/); assert.match(await p.locator('[data-st-card="russian"]').innerText(), /Move 2/);
      await p.click('[data-st-go]'); await wait(300); assert.ok(await inGame()); assert.deepEqual(await saved(), g);
      // left right after my move: the computer waits behind the cards, and answers after Continue
      await p.evaluate((n) => new Promise((done) => { const c = CkApp.cur(), m = CkRules.legal(c.st)[0]; CkApp.onSquare(m.path[0]); m.path.slice(1).forEach((x) => CkApp.onSquare(x));
        const look = () => { if (JSON.parse(localStorage['checkers:v1']).game.st.moves.length > n) { document.querySelector('#tabs [data-tab=play]').click(); done(); } else setTimeout(look, 5); }; look(); }), g.n); await wait(300); assert.equal(await cards(), 6, 'Play tapped in the game: the cards');
      const s = await saved(); assert.notEqual(s.turn, s.my, 'the computer is next'); await wait(2500); assert.deepEqual(await saved(), s, 'the computer waits');
      await p.click('[data-st-go]'); await myTurn(); g = await saved(); assert.equal(g.n, s.n + 1, 'and answers after Continue');
    });
    await t.test('opening the site again shows the cards with Continue', async () => {
      await open(); assert.equal(await cards(), 6); await p.click('[data-st-go]'); await wait(300); assert.ok(await inGame()); assert.deepEqual(await saved(), g);
      await p.click('#tabs [data-tab=puzzles]'); await p.click('#tabs [data-tab=play]'); await wait(300); assert.ok(await inGame(), 'from another section: the game');
      await p.click('#tabs [data-tab=play]'); await wait(300); assert.equal(await cards(), 6);
    });
    await t.test('a new game over the saved one asks first; no keeps it, yes counts the loss once', async () => {
      const n = await games();
      for (const what of ['[data-st-card="american"]', 'more', '[data-st-link="online"]', '[data-st-link="daily"]', 'panel']) {
        if (what === 'more') { await p.click('[data-st-card="more"]'); await p.click('#sheet [data-variant="pool"]'); }
        else if (what === 'panel') { await p.click('[data-st-link="stats"]'); await p.waitForSelector('.pf-panel'); for (const k of ['daily', 'levels']) { const tab = p.locator(`.pf-panel [data-tab="${k}"]`); if (!(await p.locator('.pf-panel [data-pf="play"]').isVisible()) && await tab.isVisible()) await tab.click(); } await p.click('.pf-panel [data-pf="play"]'); }
        else await p.click(what);
        await wait(700); assert.equal(await asks(), 1, what); assert.match(await p.locator('.confirm-back, .pf-ask').innerText(), /counts as a loss/, what);
        if (what.includes('online')) await back(); else await p.click(no);
        await wait(400); assert.equal(await asks(), 0); assert.deepEqual(await saved(), g, what); assert.equal(await cards(), 6, what);
      }
      assert.equal(await games(), n, 'nothing recorded');
      await p.click('[data-st-card="american"]'); await p.waitForSelector(yes); await shot('asks'); await p.click(yes); await p.waitForSelector('[data-start]');
      assert.equal(await saved(), null); assert.equal(await games(), n + 1); assert.equal(await picked(), 'American');
      await back(); assert.equal(await cards(), 6); assert.equal(await p.locator('[data-st-go]').count(), 0);
    });
    await t.test('a challenge game asks with its own question', async () => {
      await p.click('[data-st-card="american"]'); await p.evaluate(() => { if (!Profile.challengeOn()) Profile.setChallenge(true); }); await p.click('[data-start]'); await wait(300); await move(); await wait(300); await myTurn();
      await back(); assert.equal(await cards(), 6); const n = await games(), s = await saved();
      await p.click('[data-st-card="casual"]'); await wait(500); assert.match(await p.locator('.pf-ask').innerText(), /Quit this challenge game/); await p.click(no); await wait(400); assert.deepEqual(await saved(), s); assert.equal(await cards(), 6);
      await p.click('[data-st-card="casual"]'); await wait(500); await p.click(yes); await wait(500); assert.equal(await picked(), 'Casual'); assert.equal(await games(), n + 1);
      await p.evaluate(() => Profile.setChallenge(false)); await back(); assert.equal(await cards(), 6);
    });
    await t.test('Play online, Daily and My stats from the cards', async () => {
      await p.click('[data-st-link="stats"]'); await p.waitForSelector('.pf-panel'); await back(); assert.equal(await p.locator('.pf-panel').count(), 0); assert.equal(await cards(), 6);
      await p.click('[data-st-link="online"]'); await p.waitForSelector('[data-on="create"]'); await p.click('[data-on="back"]'); await wait(400); assert.equal(await cards(), 6, 'Back from online');
      await p.click('[data-st-link="online"]'); await p.waitForSelector('[data-on="create"]'); await back(); assert.equal(await cards(), 6, 'the phone’s Back from online');
      await p.click('[data-st-link="daily"]'); await wait(500); assert.ok(await inGame()); await back();
      assert.match(await p.locator('[data-st-go]').innerText(), /Daily game/);
      await p.click('[data-st-link="daily"]'); await wait(400); assert.ok(await inGame(), 'today’s Daily goes on');
    });
    await t.test('straight in: #play, the sections, an invite, a shared game, an online room; a room that is gone shows the cards', async () => {
      await open('#play'); assert.ok(await inGame()); assert.equal(await cards(), 0);
      await open('#puzzles'); assert.ok(await p.locator('#v-puzzles').isVisible());
      const set = (o) => p.evaluate((v) => { const s = JSON.parse(localStorage['checkers:v1']); Object.assign(s, v); localStorage['checkers:v1'] = JSON.stringify(s); }, o);
      const link = await p.evaluate(() => { let st = CkRules.newGame('american'); for (let i = 0; i < 4; i++) st = CkRules.act(st, st.turn, { path: CkRules.legal(st)[0].path }); return '#g=' + CkShare.encode(st); });
      await open(link); assert.ok(await p.locator('#v-review .board').isVisible()); assert.equal(await cards(), 0);
      await set({ game: null, online: false }); await open('?join=77&t=5'); await wait(400); assert.equal(await cards(), 0); assert.equal(await p.locator('#on-code').inputValue(), '77');
      await set({ online: true }); await open(); assert.equal(await cards(), 0); assert.match(await p.locator('#v-play').innerText(), /42/);
      await set({ online: true }); await p.evaluate(() => { sessionStorage.gone = 1; }); await open(); assert.equal(await cards(), 6);
    });
    await t.test('no page errors', () => assert.deepEqual(errs, []));
  });
}
