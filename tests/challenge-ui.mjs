// Challenge games + game log, headless: node tests/challenge-ui.mjs <url> [shotDir]
import { check } from '../../_profile/tools/challenge-check.mjs';
const menu = async (p) => { await p.click('[data-act="menu"]'); await p.waitForTimeout(200); await p.click('[data-m="new"]'); await p.waitForTimeout(200); };
await check({
  game: 'checkers', url: process.argv[2], out: process.argv[3],
  ready: async (p) => { const no = p.getByText('No thanks', { exact: true }); if (await no.isVisible().catch(() => false)) await no.click();
    // the first screen: on with the saved game, else the American card
    const go = p.locator('[data-st-go]:visible'), card = p.locator('[data-st-card="american"]:visible');
    if (await go.count()) await go.click(); else if (await card.count()) await card.click();
    await p.waitForTimeout(150); },
  setup: async (p) => { await p.click('[data-set="level"] [data-v="1"]'); await p.click('[data-set="side"] [data-v="first"]'); },
  start: (p) => p.click('[data-start]'),
  off: (p) => p.evaluate(() => document.querySelector('[data-act="undo"]').disabled && document.querySelector('[data-act="hint"]').disabled && !document.querySelector('.evalbar:not(.off)')),
  move: async (p) => { await p.evaluate(() => { const c = CkApp.cur(), m = CkRules.legal(c.st)[0]; CkApp.onSquare(m.path[0]); m.path.slice(1).forEach((x) => CkApp.onSquare(x)); }); await p.waitForTimeout(1500); },
  resume: () => {},
  leave: menu,
  lost: () => { const s = JSON.parse(localStorage['checkers:v1']); s.game = null; localStorage['checkers:v1'] = JSON.stringify(s); },
  finish: async (p) => { for (let i = 0; i < 600; i++) { const st = await p.evaluate(() => { const c = CkApp.cur(); if (!c || c.st.result) return 1; if (c.st.turn === c.my && !CkApp.ui.anim && !CkApp.ui.thinking) { const l = CkRules.legal(c.st), m = l[Math.floor(Math.random() * l.length)]; CkApp.onSquare(m.path[0]); m.path.slice(1).forEach((x) => CkApp.onSquare(x)); } return 0; }); if (st) return; await p.waitForTimeout(150); } },
  finishMs: 10000, need: ['n', 'f', 'k', 'l', 'v', 'o'], x: ['took', 'lost', 'kings', 'jump', 'end'],
});
