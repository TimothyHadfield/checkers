// Quitting a challenge game from the Game menu, in WebKit (phone) and Chrome (laptop), on this folder: node tests/quit-ui.mjs [shotDir]
// (Playwright from ~/.claude/tools; ROOT=<folder> tests another copy; URL=<address> the live site)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2];
const pw = createRequire(join(homedir(), '.claude/tools/package.json'))('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  try { const d = await readFile(join(ROOT, p)); r.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'text/plain' }); r.end(d); } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL_ = process.env.URL || `http://127.0.0.1:${server.address().port}/`;
let bad = 0;
const ok = (name, good, info) => { if (!good) bad++; console.log((good ? 'ok   ' : 'FAIL ') + name + (good ? '' : '  ' + JSON.stringify(info))); };

for (const [engine, viewport] of [['webkit', { width: 393, height: 659 }], ['chromium', { width: 1440, height: 900 }]]) {
  const b = await pw[engine].launch(), c = await b.newContext({ viewport, hasTouch: engine === 'webkit', serviceWorkers: 'block' }), p = await c.newPage();
  p.setDefaultTimeout(8000);
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('about:blank'); await p.goto(URL_); await p.waitForFunction(() => window.CkApp);
    const no = p.getByText('No thanks', { exact: true }); if (await no.isVisible().catch(() => false)) await no.click();
    const see = () => p.evaluate(() => ({ at: location.pathname, ask: (document.querySelector('.pf-ask') || {}).innerText || '', stats: !!document.querySelector('.pf-panel'), menu: !!document.querySelector('#sheet'), game: !!CkApp.cur(), setup: !!document.querySelector('[data-start]') }));
    const back = async () => { await p.goBack({ timeout: 3000, waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(300); return see(); };
    const menu = async k => { await p.click('[data-act="menu"]'); await p.waitForTimeout(200); await p.click(`[data-m="${k}"]`); await p.waitForTimeout(500); return see(); };
    await p.click('[data-st-card="american"]'); // the first screen: the rules, then the setup
    await p.click('[data-set="level"] [data-v="1"]'); await p.click('[data-set="side"] [data-v="first"]');
    await p.evaluate(() => { if (!Profile.challengeOn()) Profile.setChallenge(true); });
    await p.click('[data-start]'); await p.waitForTimeout(300);
    for (let i = 0; i < 2; i++) { await p.evaluate(() => { const c = CkApp.cur(), m = CkRules.legal(c.st)[0]; CkApp.onSquare(m.path[0]); m.path.slice(1).forEach(x => CkApp.onSquare(x)); }); await p.waitForTimeout(1500); }
    let s = await menu('new'); ok(`${engine}: Game > New game asks, and the question stays`, /Quit this challenge game/.test(s.ask) && s.game, s);
    if (out) await p.screenshot({ path: join(out, `quit-${engine}.png`) });
    s = await back(); ok(`${engine}: Back = Keep playing`, !s.ask && s.game && !s.setup, s);
    s = await menu('new'); await p.click('.pf-dlg [data-a="0"]'); await p.waitForTimeout(300); s = await see(); ok(`${engine}: Keep playing keeps the game`, !s.ask && s.game && !s.setup, s);
    s = await menu('me'); ok(`${engine}: Game > My stats opens and stays`, s.stats, s);
    s = await back(); ok(`${engine}: Back closes My stats, the game stays`, !s.stats && s.game, s);
    s = await menu('new'); await p.click('.pf-dlg [data-a="1"]'); await p.waitForTimeout(500); s = await see(); ok(`${engine}: Quit ends it: the new-game screen`, !s.ask && s.setup, s);
    const r = await p.evaluate(() => Profile.log().slice(-1)[0]); ok(`${engine}: and it counts as a loss, once`, r && r.c && (await p.evaluate(() => Profile.log().length)) === 1, r);
  } catch (e) { ok(`${engine}: ran`, false, e.message.split('\n')[0]); }
  ok(`${engine}: no page errors`, !errs.length, errs);
  await b.close();
}
server.closeAllConnections(); server.close();
console.log(bad ? `FAILED ${bad}` : 'PASS'); process.exit(bad ? 1 : 0);
