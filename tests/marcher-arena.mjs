/* Marcher against our Expert, American checkers. Experiment only: see docs/marcher-plan.md.
     node tests/marcher-arena.mjs check <engine dir> <tables dir>          the bridge, and that planted mistakes are caught
     node tests/marcher-arena.mjs positions <out.json> [engine dir]        positions (and depth-11 answers) for tests/marcher-page.mjs
     node tests/marcher-arena.mjs play <engine dir|self> <tables dir|-> <share> <pairs> <seed> <shard> <shards> <out.json> [nodes]
     node tests/marcher-arena.mjs sum <label> <z> <shard files...>
   `share`: Marcher's time a move as a share of our Expert's. Expert keeps its fixed number of positions, as on the site;
   Marcher may use share x the average time Expert's own (not forced) moves have taken so far in the same process, so
   both get the same machine. `self` seats Expert on both sides (must come out at exactly 50%).
   Pair k: one opening of 4 random legal moves (never one that is already over), played twice with the colours swapped.
   Each game starts with empty memory on both sides. Draw rules are the site's. Scores are Marcher's; intervals over pairs. */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { R, loadMarcher, choose, search, masks, stepCount } from './marcher-bridge.mjs';
const require = createRequire(import.meta.url);
const L = require('../js/levels.js');
const OPEN = 4, MAXPLY = 300, TOP = L.LEVELS[L.LEVELS.length - 1].id;

function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function freshExpert() { const f = require.resolve('../js/engine.js'); delete require.cache[f]; const E = require(f); delete require.cache[f]; return E; }
function randomMoves(r, plies) {
  for (;;) {
    let st = R.newGame('american');
    for (let i = 0; i < plies && !st.result; i++) { const ms = R.legal(st); st = R.act(st, st.turn, { path: ms[Math.floor(r() * ms.length)].path }); }
    if (!st.result) return st;
  }
}
/** Positions from random games (odd ones, many kings) and from quick computer games (normal ones). */
function sample(games, seed) {
  const out = [], E = freshExpert();
  for (let g = 0; g < games; g++) {
    const r = rng(seed * 7919 + g), fast = g % 2;
    let st = randomMoves(r, OPEN);
    while (!st.result && st.ply < 140) {
      out.push(st);
      const ms = R.legal(st), m = fast ? E.think(st, { nodes: 300, seed: g * 1000 + st.ply, multi: true, noise: 20 }).move : ms[Math.floor(r() * ms.length)];
      st = R.act(st, st.turn, { path: m.path });
    }
  }
  return out;
}

async function check(dir, dbDir) {
  const fresh = loadMarcher(dir, dbDir), M = await fresh();
  let bad = 0;
  const fail = m => { console.log('FAIL ' + m); bad++; };
  console.log(`vector path ${M._wasm_nnue_simd()} (1 = SIMD); endgame tables up to ${M._wasm_db_max_pieces()} pieces`);
  if (M._wasm_db_max_pieces() < 2) fail('no endgame tables');
  const all = sample(24, 5), turns = all.filter((_, i) => i % 3 === 0);
  // 1. move counts, one jump at a time, 3 steps deep
  const count = (st, d, fault) => { const k = masks(st.board, fault); return M._wasm_perft(k[0], k[1], k[2], k[3], (fault === 'side' ? 1 - st.turn : st.turn) + 1, d); };
  let same = 0, total = 0;
  for (const st of turns) { const a = count(st, 3), b = stepCount(st.board, st.turn, 3); total += b; if (a === b) same++; else if (same >= 0) fail(`count ${a}, ours ${b} at ${R.posKey(st.board, st.turn)}`); if (bad > 5) break; }
  const start = R.newGame('american');
  for (let d = 1; d <= 6; d++) if (count(start, d) !== stepCount(start.board, 0, d)) fail('start position, depth ' + d);
  const jumps = turns.filter(s => R.legal(s).some(m => m.caps.length)).length, multi = turns.filter(s => R.legal(s).some(m => m.caps.length > 1)).length, kings = turns.filter(s => s.board.some(x => Math.abs(x) === 2)).length;
  console.log(`same counts on ${same} of ${turns.length} positions (${total} lines; ${jumps} with a forced jump, ${multi} with a multiple jump, ${kings} with kings) and from the start to depth 6`);
  // 2. whole moves are legal
  let n = 0;
  for (const st of turns) { try { choose(M, st, 0.02); n++; } catch (e) { fail(e.message); break; } }
  console.log(`legal move on ${n} of ${turns.length} positions`);
  // 3. the score is for the side to move, whichever side that is: two kings against one man, and one king against one
  for (const side of [0, 1]) {
    const b = new Array(32).fill(0), up = side === 0 ? 1 : -1; b[13] = 2 * up; b[14] = 2 * up; b[17] = 2 * up; b[side === 0 ? 2 : 29] = -up;
    const A = await fresh();
    const good = search(A, b, side, 0.2, 50, -1).score, lost = search(A, b, 1 - side, 0.2, 50, -1).score;
    console.log(`three kings against a man, side ${side}: ${good} to move, ${lost} for the other side to move`);
    if (!(good > 500 && lost < -500)) fail('score sign, side ' + side);
  }
  // 4. planted mistakes
  const mj = all.filter(s => R.legal(s).filter(m => m.caps.length > 1).length > 1);
  for (const [fault, list] of [['flip', turns], ['side', turns], ['kings', turns], ['swap', turns], ['nopin', mj]]) {
    let c = 0, why = '';
    const some = list.filter((_, i) => i % Math.max(1, Math.floor(list.length / 120)) === 0);
    for (const st of some) { try { choose(M, st, 0.005, 50, fault); } catch (e) { c++; why = why || String(e.message).split(' (')[0]; } }
    console.log(`planted "${fault}": caught on ${c} of ${some.length} positions (${why})`);
    if (!c && fault !== 'nopin') fail('planted mistake not caught: ' + fault);
  }
  console.log(bad ? 'BRIDGE NOT OK' : 'BRIDGE OK');
  process.exitCode = bad ? 1 : 0;
}

async function play(dir, dbDir, share, pairs, seed, shard, shards, out, nodes) {
  const self = dir === 'self', fresh = self ? null : loadMarcher(dir, dbDir === '-' ? null : dbDir);
  const expert = (E, st, s) => { const o = L.optsFor(TOP, st, s); if (nodes) o.nodes = nodes; return E.think(st, o); };
  const tm = { ours: [0, 0, 0], theirs: [0, 0, 0, 0] }; // ms, moves, longest (, positions searched); forced moves left out
  // warm-up: a first idea of Expert's time a move
  if (!self) { const E = freshExpert(); let ms = 0; const ps = sample(2, 3).filter(s => R.legal(s).length > 1).filter((_, i) => i % 8 === 0).slice(0, 8); for (const [i, st] of ps.entries()) { const t = performance.now(); expert(E, st, 1); if (i > 1) ms += performance.now() - t; } tm.ours = [ms, ps.length - 2, 0]; }
  const rows = [];
  for (let k = shard; k < pairs; k += shards) {
    const start = randomMoves(rng(seed * 7919 + k), OPEN), row = [k];
    for (const mine of [0, 1]) { // the side Marcher plays
      const E = freshExpert(), M = self ? freshExpert() : await fresh();
      let st = start;
      while (!st.result && st.ply < MAXPLY) {
        const theirs = st.turn === mine, noise = (seed * 1000003 + k * 1009 + st.ply) | 0, t = performance.now();
        const o = !theirs ? expert(E, st, noise) : self ? expert(M, st, noise) : choose(M, st, share * tm.ours[0] / tm.ours[1] / 1000);
        const ms = performance.now() - t;
        if (!o.move || !R.findMove(st, o.move.path)) throw new Error('illegal move at ply ' + st.ply);
        if (!o.forced) { const c = theirs ? tm.theirs : tm.ours; c[0] += ms; c[1]++; c[2] = Math.max(c[2], ms); if (theirs) c[3] += o.nodes; }
        st = R.act(st, st.turn, { path: o.move.path });
      }
      const w = st.result ? st.result.winner : null;
      row.push({ score: w == null ? 0.5 : w === mine ? 1 : 0, plies: st.ply, why: st.result ? st.result.reason : 'cap' });
    }
    rows.push(row);
    writeFileSync(out, JSON.stringify({ pairs, seed, shard, shards, share, rows, tm }));
  }
}

function sum(label, z, files) {
  const parts = files.map(f => JSON.parse(readFileSync(f, 'utf8'))), rows = parts.flatMap(p => p.rows), want = parts[0].pairs;
  if (rows.length !== want || new Set(rows.map(r => r[0])).size !== want || parts.some(p => p.seed !== parts[0].seed || p.pairs !== want || p.share !== parts[0].share)) throw new Error(`have ${rows.length} pairs of ${want}`);
  const xs = rows.map(r => (r[1].score + r[2].score) / 2), m = xs.reduce((a, b) => a + b, 0) / want;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (want - 1)), se = sd / Math.sqrt(want);
  const games = rows.flatMap(r => [r[1], r[2]]), n = f => games.filter(f).length, pc = x => (100 * x).toFixed(1) + '%';
  const why = {}; for (const g of games) why[g.why] = (why[g.why] || 0) + 1;
  const add = (k, i) => parts.reduce((a, p) => a + p.tm[k][i], 0), ms = k => `${(add(k, 0) / add(k, 1)).toFixed(0)} ms (longest ${Math.max(...parts.map(p => p.tm[k][2])).toFixed(0)})`;
  console.log(`== ${label}: ${games.length} games, ${want} openings, seed ${parts[0].seed}, time share ${parts[0].share}`);
  console.log(`  wins ${n(g => g.score === 1)}, draws ${n(g => g.score === 0.5)}, losses ${n(g => g.score === 0)} = ${pc(m)} (95% ${pc(m - 1.96 * se)} to ${pc(m + 1.96 * se)}; bar range ${pc(m - z * se)} to ${pc(m + z * se)})`);
  console.log(`  pair spread ${sd.toFixed(3)}; average ${Math.round(games.reduce((a, g) => a + g.plies, 0) / games.length)} plies; endings ${JSON.stringify(why)}`);
  console.log(`  time a move: ${ms('theirs')} against Expert ${ms('ours')}; positions a move ${Math.round(add('theirs', 3) / add('theirs', 1))}`);
  console.log(`  bar (lower end above 50%, z ${z}): ${m - z * se > 0.5 ? 'PASS' : 'NOT PASSED'}`);
}

async function positions(out, dir) {
  const list = sample(6, 9).filter(s => R.legal(s).length > 1).filter((_, i) => i % 6 === 0).slice(0, 40);
  const fresh = dir ? loadMarcher(dir, null) : null, rows = [];
  for (const st of list) {
    const row = { m: masks(st.board).map(String), p: st.turn + 1 };
    if (fresh) { const M = await fresh(), s = search(M, st.board, st.turn, 1e9, 11, -1); row.nodes = s.nodes; row.score = s.score; }
    rows.push(row);
  }
  writeFileSync(out, JSON.stringify(rows));
}

const [, , cmd, ...a] = process.argv;
if (cmd === 'check') await check(a[0], a[1]);
else if (cmd === 'positions') await positions(a[0], a[1]);
else if (cmd === 'play') await play(a[0], a[1], +a[2], +a[3], +a[4], +a[5], +a[6], a[7], +a[8] || 0);
else if (cmd === 'sum') sum(a[0], +a[1], a.slice(2));
else { console.log('see the top of the file'); process.exitCode = 1; }
