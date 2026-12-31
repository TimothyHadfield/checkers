// Can you see the whole game? (fit pass 2026-11-27)
//   node tests/fit-ui.mjs <url> [--shots dir]
// A crowded midgame (both sides have kings, 6+ checkers taken each, coach line and move list showing),
// American 8x8 and International 10x10, plus a normal early game, at iPhone, iPhone SE, phone sideways
// and two laptop sizes. Checks: the board is as big as the screen allows (no big empty table beside a
// small board), squares are big enough to tap, the player rows / counts / coach line are readable and on
// screen, the buttons are tappable, no page scroll either way, no console errors.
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

const SIZES = [
  ['phone 393x659', 'webkit', { width: 393, height: 659 }, true],
  ['iPhone SE 320x568', 'webkit', { width: 320, height: 568 }, true],
  ['sideways 659x393', 'webkit', { width: 659, height: 393 }, true],
  ['laptop 1280x800', 'chromium', { width: 1280, height: 800 }, false],
  ['laptop 1440x900', 'chromium', { width: 1440, height: 900 }, false],
];

// a real game played with the rules: random legal moves (seeded) until both sides have a king and have
// taken at least `caps` checkers, with pieces still on the board and the game not over
const BUILD = ([variant, caps, minPly]) => {
  const R = window.CkRules;
  let seed = 7;
  for (let tries = 0; tries < 400; tries++) {
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let st = R.newGame(variant);
    const n0 = st.board.filter(x => x).length / 2;
    for (let ply = 0; ply < 300 && !st.result; ply++) {
      const ms = R.legal(st);
      if (!ms.length) break;
      const m = ms[Math.floor(rnd() * ms.length)];
      st = R.act(st, st.turn, { path: m.path });
      if (st.result) break;
      const b = st.board;
      const k0 = b.some(x => x === 2), k1 = b.some(x => x === -2);
      const c0 = n0 - b.filter(x => x < 0).length, c1 = n0 - b.filter(x => x > 0).length;
      const ok = caps ? k0 && k1 && c0 >= caps && c1 >= caps && c0 < n0 - 2 && c1 < n0 - 2 : st.moves.length >= minPly;
      if (ok && st.moves.length >= minPly && st.turn === 0 && R.legal(st).length) {
        const g = { st, mode: 'two', level: 3, my: 0, anal: {}, started: Date.now() };
        const s = JSON.parse(localStorage.getItem('checkers:v1') || '{}');
        s.settings = Object.assign(s.settings || {}, { variant, mode: 'two', coach: true });
        s.game = g;
        localStorage.setItem('checkers:v1', JSON.stringify(s));
        return { ply: st.moves.length, c0, c1 };
      }
    }
  }
  return null;
};

const MEASURE = () => {
  const r = el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
  const fs = el => parseFloat(getComputedStyle(el).fontSize);
  const board = document.querySelector('#v-play .board');
  const wrap = document.querySelector('#v-play .board-wrap');
  const view = document.querySelector('#v-play');
  const tabs = document.querySelector('nav.tabs');
  const sq = document.querySelector('#v-play .board .sq');
  const rows = [...document.querySelectorAll('#v-play .pl')];
  const btns = [...document.querySelectorAll('#v-play .acts .btn')];
  const coach = document.querySelector('#v-play .coach');
  const side = document.querySelector('#g-side');
  const texts = [...document.querySelectorAll('#v-play .pl .nm, #v-play .pl .sub, #v-play .pl .cap b, #v-play .coach .msg, #v-play .coach .ev, #v-play .acts .btn, #v-play table.moves td:not(.n)')]
    .filter(e => e.getClientRects().length && e.textContent.trim());
  const cut = [...document.querySelectorAll('#v-play .pl .nm')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent);
  const se = document.scrollingElement;
  return {
    vw: innerWidth, vh: innerHeight,
    scrollW: se.scrollWidth, scrollH: se.scrollHeight,
    view: r(view), tabs: r(tabs), board: board && r(board), wrap: wrap && r(wrap), sq: sq && r(sq),
    rows: rows.map(r), btns: btns.map(r), coach: coach && r(coach), side: side && side.offsetWidth ? r(side) : null,
    minFont: Math.min(...texts.map(fs)), smallTexts: texts.filter(e => fs(e) < 12).map(e => e.className + ':' + e.textContent.slice(0, 12)),
    cut,
  };
};

const browsers = {};
for (const [label, engine, vp, touch] of SIZES) {
  if (!browsers[engine]) browsers[engine] = await pw[engine].launch();
  for (const [kind, variant, caps, minPly] of [['crowded', 'american', 6, 30], ['crowded', 'international', 8, 40], ['early', 'american', 0, 6]]) {
    const ctx = await browsers[engine].newContext({ viewport: vp, hasTouch: touch, isMobile: touch && engine !== 'webkit' ? true : undefined, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url + '#play', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.CkRules && !!window.CkApp);
    const made = await page.evaluate(BUILD, [variant, caps, minPly]);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#v-play .board .pc', { timeout: 15000 });
    await page.evaluate(() => { const p = document.querySelector('.coach-offer, [class*=offer] .btn[data-x], .co-offer'); if (p) p.remove(); });
    await page.waitForTimeout(500);
    const m = await page.evaluate(MEASURE);
    const tag = `${label} ${kind} ${variant}${made ? ` (ply ${made.ply}, taken ${made.c0}/${made.c1})` : ''}`;
    check(!!made, `${tag}: crowded game built`);
    const dim = variant === 'international' ? 10 : 8;
    const cell = m.board.w / dim;
    const bottomLimit = m.vw >= 900 ? m.vh : m.tabs.y;   // phone: tab bar at the bottom
    const topLimit = m.vw >= 900 ? m.tabs.b : 0;
    // how big could the board be? phone upright: the width; sideways: the height; laptop: the height
    // left after the two player rows (the side panel has the rest of the width)
    const land = m.vw > m.vh && m.vw < 900;
    const availH = bottomLimit - topLimit;
    let ideal, fill;
    if (m.vw >= 900) { ideal = availH - 2 * 36 - 2 * 14 - 40; fill = m.board.h / ideal; }
    else if (land) { ideal = availH - 20; fill = m.board.h / ideal; }
    else { ideal = m.vw - 24 - 18; fill = m.board.w / ideal; }
    console.log(`  ${tag}: board ${m.board.w.toFixed(0)}px, cell ${cell.toFixed(1)}px, fill ${(fill * 100).toFixed(0)}% of ${ideal.toFixed(0)}, min text ${m.minFont}px`);
    const minCell = variant === 'international' ? (m.vw < 360 ? 26 : 30) : (m.vw < 360 ? 30 : 36);
    check(cell >= minCell, `${tag}: squares ${cell.toFixed(1)} px >= ${minCell}`);
    check(fill >= 0.9, `${tag}: board uses the space (${(fill * 100).toFixed(0)}% of the most it could be)`);
    check(m.scrollW <= m.vw && m.scrollH <= m.vh, `${tag}: no page scroll (${m.scrollW}x${m.scrollH} in ${m.vw}x${m.vh})`);
    const inside = b => b && b.y >= topLimit - 1 && b.b <= bottomLimit + 1 && b.x >= -1 && b.r <= m.vw + 1;
    check(inside(m.board) && m.rows.every(inside) && m.btns.every(inside) && (!m.coach || inside(m.coach)),
      `${tag}: board, both player rows, coach line and buttons all on screen`);
    check(m.btns.length >= 2 && m.btns.every(b => b.h >= 36), `${tag}: buttons >= 36 px tall (${m.btns.map(b => b.h.toFixed(0)).join(',')})`);
    check(m.minFont >= 12, `${tag}: names, counts, coach text, buttons >= 12 px (${m.smallTexts.join(' | ') || 'ok'})`);
    check(!m.cut.length, `${tag}: no player name cut (${m.cut.join(',')})`);
    check(!errors.length, `${tag}: no console errors ${errors.join(' | ')}`);
    if (shots) await page.screenshot({ path: join(shots, `${vp.width}x${vp.height}-${kind}-${variant}.png`) });
    await ctx.close();
  }
}
for (const b of Object.values(browsers)) await b.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASS');
process.exit(failed ? 1 : 0);
