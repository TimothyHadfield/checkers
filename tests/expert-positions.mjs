/* The measured player's moves on a fixed set of positions: the answer sheet for tests/expert.test.js and expert-ui.mjs.
     node tests/expert-positions.mjs <engine dir> <out.json>        (on GitHub, in expert-build.yml)
   "Measured player" = choose() of tests/marcher-bridge.mjs, as in the counted games, with one difference: its clock can't
   be repeated, so every step is searched 11 moves deep instead, by a new engine for each position. Positions: odd ones
   (random games) and normal ones (quick computer games), with jumps and kings, both sides to move. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { R, loadMarcher, choose } from './marcher-bridge.mjs';
const E = createRequire(import.meta.url)('../js/engine.js');
const rng = seed => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const list = [];
for (let g = 0; g < 10; g++) {
  const r = rng(8101 + g); let st = R.newGame('american');
  while (!st.result && st.ply < 120) {
    const ms = R.legal(st);
    if (st.ply >= 4 && ms.length > 1) list.push(st);
    const m = g % 2 && st.ply >= 4 ? E.think(st, { nodes: 300, seed: g * 1000 + st.ply, multi: true, noise: 20 }).move : ms[Math.floor(r() * ms.length)];
    st = R.act(st, st.turn, { path: m.path });
  }
}
const multi = list.filter(s => R.legal(s).some(m => m.caps.length > 1)), some = [...new Set(list.filter((_, i) => i % 9 === 0).concat(multi.slice(0, 12)))];
const fresh = loadMarcher(process.argv[2], null), rows = [];
for (const st of some) { const r = choose(await fresh(), st, 1e9, 11); rows.push({ b: st.board, t: st.turn, p: r.move.path, s: r.score ?? 0, n: r.nodes }); }
writeFileSync(process.argv[3], '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n');
console.log(`${rows.length} positions, ${multi.length} found with a multiple jump, ${rows.filter(r => r.b.some(x => Math.abs(x) === 2)).length} with kings`);
