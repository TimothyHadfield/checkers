/* Self-play positions for tuning the Expert's evaluation (Texel method: fit the evaluation so that it
   predicts the game results of the positions it is asked about).
   node tools/texel-games.js <variant> <games> <seed> <nodes> <out.jsonl>
   Plays fast games with the plain engine (random first plies + a little noise so games differ) and writes
   one line per quiet position: {b: board, t: side to move, r: result for side 0 (1, 0.5, 0)}. */
const fs = require('fs');
const R = require('../js/rules.js');
const E = require('../js/engine.js');
const [variant = 'american', games = '100', seed = '1', nodes = '2000', out = 'texel.jsonl'] = process.argv.slice(2);
function rng(s) { let a = s | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = rng(+seed * 7919);
const lines = [];
fs.writeFileSync(out, '');
for (let gi = 0; gi < +games; gi++) {
  let st = R.newGame(variant);
  const open = 2 + Math.floor(r() * 6);
  for (let i = 0; i < open && !st.result; i++) { const ms = R.legal(st); st = R.act(st, st.turn, { path: ms[Math.floor(r() * ms.length)].path }); }
  E.clearTT();
  const pos = [];
  while (!st.result && st.ply < 250) {
    const ms = R.legal(st);
    if (ms.length > 1 && ms[0].caps.length === 0) pos.push({ b: st.board.slice(), t: st.turn });
    const o = { nodes: +nodes, seed: (r() * 1e9) | 0 };
    if (st.ply < 16) { o.multi = true; o.noise = 25; }
    const out = E.think(st, o);
    st = R.act(st, st.turn, { path: out.move.path });
  }
  const w = st.result ? st.result.winner : null;
  const res = w == null ? 0.5 : w === 0 ? 1 : 0;
  const chunk = pos.map(p => JSON.stringify({ g: +seed * 100000 + gi, b: p.b, t: p.t, r: res }));
  lines.push(...chunk);
  fs.appendFileSync(out, chunk.join('\n') + '\n'); // written game by game, so a stopped run keeps what it made
  if ((gi + 1) % 50 === 0) console.error(variant + ' ' + (gi + 1) + ' games, ' + lines.length + ' positions');
}
console.error('wrote ' + lines.length + ' positions to ' + out);
