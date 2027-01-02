/* Games of the Expert exactly as the page seats it (js/expert.js player(), js/marcher/). On GitHub, expert-games.yml.
     node tests/expert-arena.mjs play <other> <pairs> <seed> <shard> <shards> <out.json> [slower] [fixed]
         other = a level id of js/levels.js; 5 = the Expert of js/engine.js it replaces. Openings of 4 random moves, each
         played twice with the colours swapped. slower 4 = a quarter of the time, as on a device four times slower. fixed = always the best opening move.
     node tests/expert-arena.mjs limit <games> <seed> <shard> <shards> <out.json>
         games against Hard; wherever 15 king moves each are left before the draw and the Expert is to move, the game is
         played on twice: by Marcher alone ("plain") and with the care for our draw rules.
     node tests/expert-arena.mjs sum <files...> */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const R = require('../js/rules.js'), L = require('../js/levels.js'), X = require('../js/expert.js');
const fresh = async () => X.player(await require('../js/marcher/marcher.js')());
const engine = () => { const f = require.resolve('../js/engine.js'); delete require.cache[f]; const E = require(f); delete require.cache[f]; return E; };
const rng = seed => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function opening(r) { for (;;) { let st = R.newGame('american'); for (let i = 0; i < 4 && !st.result; i++) { const ms = R.legal(st); st = R.act(st, st.turn, { path: ms[Math.floor(r() * ms.length)].path }); } if (!st.result) return st; } }
const MAX = 300;

/** Plays on from st; `mine` is the Expert's side. */
async function game(st, mine, other, o, stop) {
  const P = await fresh(), E = engine(), tm = { ms: 0, n: 0, worst: 0, nodes: 0, why: {} };
  while (!st.result && st.ply < MAX) {
    if (stop && st.turn === mine && stop(st)) return { st, tm };
    let move;
    if (st.turn === mine) {
      const t = performance.now(), r = P.think(st, o), ms = performance.now() - t;
      if (r.why !== 'only') { tm.ms += ms; tm.n++; tm.nodes += r.nodes; tm.worst = Math.max(tm.worst, ms); }
      tm.why[r.why] = (tm.why[r.why] || 0) + 1; move = r.move; tm.score = r.score;
    } else move = E.think(st, L.optsFor(other, st, (st.ply * 7919 + mine) | 0)).move;
    st = R.act(st, st.turn, { path: move.path });
  }
  const w = st.result ? st.result.winner : null;
  return { st, tm, score: w == null ? 0.5 : w === mine ? 1 : 0, end: st.result ? st.result.reason : 'cap' };
}

const [, , cmd, ...a] = process.argv;
if (cmd === 'play') {
  const [other, pairs, seed, shard, shards] = a.slice(0, 5).map(Number), slow = +a[6] || 1, rows = [];
  for (let k = shard; k < pairs; k += shards) for (const mine of [0, 1]) {
    const g = await game(opening(rng(seed * 7919 + k)), mine, other, { seconds: X.SECONDS / slow, look: X.LOOK / slow, random: rng(k * 2 + mine), fixed: a[7] === 'fixed' });
    rows.push({ k, mine, score: g.score, end: g.end, plies: g.st.ply, tm: g.tm });
    writeFileSync(a[5], JSON.stringify({ kind: 'play', other, pairs, slow, fixed: a[7] === 'fixed', rows }));
  }
} else if (cmd === 'limit') {
  const [games, seed, shard, shards] = a.slice(0, 4).map(Number), rows = [], o = { seconds: 0.1, look: 0.1 };
  let played = 0;
  for (let k = shard; k < games; k += shards) {
    const mine = k % 2, near = await game(opening(rng(seed * 7919 + k)), mine, 4, Object.assign({ plain: true }, o), s => s.kq >= 50 && R.legal(s).length > 1);
    played++;
    if (near.end === undefined) {
      const plain = await game(near.st, mine, 4, Object.assign({ plain: true }, o)), care = await game(near.st, mine, 4, o);
      rows.push({ k, before: near.tm.score, men: near.st.board.filter(x => x === (mine ? -1 : 1)).length, theirs: near.st.board.filter(x => x === (mine ? 1 : -1)).length, plain: [plain.score, plain.end], care: [care.score, care.end], why: care.tm.why });
    }
    writeFileSync(a[4], JSON.stringify({ kind: 'limit', games, played, rows }));
  }
} else if (cmd === 'sum') {
  const parts = a.map(f => JSON.parse(readFileSync(f, 'utf8'))), rows = parts.flatMap(p => p.rows), count = (xs, f) => { const o = {}; for (const x of xs) { const k = f(x); o[k] = (o[k] || 0) + 1; } return JSON.stringify(o); };
  if (parts[0].kind === 'play') {
    if (rows.length !== 2 * parts[0].pairs) throw new Error(`have ${rows.length} games of ${2 * parts[0].pairs}`);
    const by = new Map(); for (const r of rows) by.set(r.k, (by.get(r.k) || 0) + r.score / 2);
    const xs = [...by.values()], m = xs.reduce((p, c) => p + c, 0) / xs.length, se = Math.sqrt(xs.reduce((p, c) => p + (c - m) ** 2, 0) / (xs.length - 1) / xs.length), pc = x => (100 * x).toFixed(1) + '%', s = f => rows.reduce((p, r) => p + f(r), 0), why = {};
    for (const r of rows) for (const k in r.tm.why) why[k] = (why[k] || 0) + r.tm.why[k];
    console.log(`Expert (time / ${parts[0].slow}${parts[0].fixed ? ', fixed openings' : ''}) against level ${parts[0].other}: ${rows.length} games, won ${s(r => +(r.score === 1))}, drawn ${s(r => +(r.score === 0.5))}, lost ${s(r => +(r.score === 0))} = ${pc(m)} (95% ${pc(m - 1.96 * se)} to ${pc(m + 1.96 * se)}); endings ${count(rows, r => r.end)}`);
    console.log(`  a move: ${(s(r => r.tm.ms) / s(r => r.tm.n)).toFixed(0)} ms, longest ${Math.max(...rows.map(r => r.tm.worst)).toFixed(0)}, ${Math.round(s(r => r.tm.nodes) / s(r => r.tm.n))} positions; reasons ${JSON.stringify(why)}`);
  } else {
    console.log(`near the king-move limit: ${rows.length} of ${parts.reduce((p, c) => p + c.played, 0)} games; result for the Expert, plain then with care: ${count(rows, r => r.plain[0] + ' > ' + r.care[0])}`);
    for (const [name, f] of [['ahead', r => r.before > 30], ['even', r => Math.abs(r.before) <= 30], ['behind', r => r.before < -30]]) { const x = rows.filter(f); console.log(`  ${name}: ${x.length} games, plain ${x.reduce((p, r) => p + r.plain[0], 0)} points (${count(x, r => r.plain[1])}), with care ${x.reduce((p, r) => p + r.care[0], 0)} (${count(x, r => r.care[1])})`); }
    console.log('  ' + rows.slice(0, 60).map(r => JSON.stringify([r.before, r.men, r.theirs, r.plain, r.care, r.why])).join('\n  '));
  }
} else { console.log('see the top of the file'); process.exitCode = 1; }
