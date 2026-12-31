// End of a game (Tim, 2026-12-09): "Once a game finishes, the user wants to be able to see how everything
// went ... or just have a picture of the board". A real finished game (random legal moves to the end), then:
// the end card shows; "See the board" hides it and every square of the board can be seen and tapped (nothing
// on top); a "Game over" bar with "Show result" is on screen; "Show result" brings the card back
// (Review + New game). Phone 393x659 (WebKit) and laptop 1280x800.
//   node tests/endview-ui.mjs <url> [--shots dir]
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
const require = createRequire(join(homedir(), '.claude/tools/') + 'x.js');
const pw = require('playwright');

const args = process.argv.slice(2);
const url = (args.find(a => a.startsWith('http')) || 'http://127.0.0.1:8783/').replace(/[#?].*$/, '');
const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

const FINISH = () => {
  const R = window.CkRules;
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let tries = 0; tries < 50; tries++) {
    let st = R.newGame('american');
    for (let ply = 0; ply < 400 && !st.result; ply++) {
      const ms = R.legal(st);
      if (!ms.length) break;
      st = R.act(st, st.turn, { path: ms[Math.floor(rnd() * ms.length)].path });
    }
    if (st.result) {
      const s = JSON.parse(localStorage.getItem('checkers:v1') || '{}');
      s.settings = Object.assign(s.settings || {}, { variant: 'american', mode: 'two', coach: true });
      s.game = { st, mode: 'two', level: 3, my: 0, anal: {}, started: Date.now() };
      localStorage.setItem('checkers:v1', JSON.stringify(s));
      return st.moves.length;
    }
  }
  return 0;
};
const LOOK = () => {
  const board = document.querySelector('#v-play .board');
  const sqs = [...board.querySelectorAll('.sq')];
  const covered = sqs.filter(s => { const b = s.getBoundingClientRect(); const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !hit || !board.contains(hit); }).length;
  const bar = document.querySelector('#v-play .endbar');
  const tabs = document.querySelector('nav.tabs');
  const limit = innerWidth >= 900 ? innerHeight : tabs.getBoundingClientRect().top;
  const bb = bar && bar.getBoundingClientRect();
  return { squares: sqs.length, covered, card: !!document.querySelector('#v-play .endcard'), bar: bar ? bar.textContent : '', barOn: !!bb && bb.top >= 0 && bb.bottom <= limit + 1, scrollW: document.scrollingElement.scrollWidth - innerWidth };
};

for (const [label, engine, vp] of [['phone 393x659', 'webkit', { width: 393, height: 659 }], ['laptop 1280x800', 'chromium', { width: 1280, height: 800 }]]) {
  const browser = await pw[engine].launch();
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url + '#play', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.CkRules && !!window.CkApp);
  const plies = await page.evaluate(FINISH);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#v-play .board .sq', { timeout: 15000 });
  await page.evaluate(() => { const p = document.querySelector('.coach-offer, .co-offer'); if (p) p.remove(); });
  await page.waitForTimeout(500);
  check(plies > 0, `${label}: finished game built (${plies} moves)`);
  const a = await page.evaluate(LOOK);
  check(a.card, `${label}: end card shows`);
  if (shots) await page.screenshot({ path: join(shots, `${vp.width}-1-result.png`) });
  const see = page.locator('#v-play .endcard [data-act="seeboard"]');
  check(await see.count() === 1, `${label}: "See the board" on the end card`);
  if (await see.count()) {
    await see.click(); await page.waitForTimeout(300);
    const b = await page.evaluate(LOOK);
    check(!b.card && b.squares >= 32 && b.covered === 0, `${label}: board uncovered (${b.covered}/${b.squares} squares covered, card ${b.card})`);
    check(/Game over/.test(b.bar) && /Show result/.test(b.bar) && b.barOn, `${label}: Game over bar on screen ("${b.bar}")`);
    check(b.scrollW <= 0, `${label}: no sideways scroll`);
    if (shots) await page.screenshot({ path: join(shots, `${vp.width}-2-board.png`) });
    await page.locator('#v-play .endbar [data-act="showresult"]').click(); await page.waitForTimeout(300);
    const c = await page.evaluate(LOOK);
    check(c.card && await page.locator('#v-play .endcard [data-act="new"]').count() === 1 && await page.locator('#v-play .endcard [data-act="review"]').count() === 1, `${label}: Show result brings the card back (Review, New game)`);
  }
  check(!errors.length, `${label}: no console errors ${errors.join(' | ')}`);
  await browser.close();
}
console.log(failed ? `${failed} FAILED` : 'ALL PASS');
process.exit(failed ? 1 : 0);
