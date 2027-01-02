/* Bridge between our rules and Marcher's WebAssembly engine. Experiment only: see docs/marcher-plan.md.
   Runs on GitHub Actions, where Marcher is built; the engine is never stored in this repo.

   Ours:     squares 0..31 row by row from the top; 1/2 = side 0 man/king (moves up), -1/-2 = side 1.
   Marcher:  four 64-bit masks (men 1, men 2, kings 1, kings 2), bit = row * 8 + column. Player 1 moves up.
             It answers one step at a time: in a multiple jump it is asked again with the jumping piece's square.

   Every turn: the number of first steps Marcher counts must equal ours, and every step it plays must belong to one
   of our legal moves. Anything else throws, so an illegal move can't enter a game.
   `fault` plants a mistake on purpose, for `node tests/marcher-arena.mjs check`. */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
export const R = require('../js/rules.js');
const V = R.V('american'), G = R.geo(8);
const bitOf = s => G.rc[s][0] * 8 + G.rc[s][1];
const sqOf = b => G.idx[b];

/** [men1, men2, kings1, kings2] as BigInts. */
export function masks(board, fault) {
  const m = [0n, 0n, 0n, 0n];
  for (let s = 0; s < 32; s++) {
    const x = board[s];
    if (!x) continue;
    const bit = 1n << BigInt(fault === 'flip' ? 63 - bitOf(s) : bitOf(s));
    m[(x < 0 ? 1 : 0) + (Math.abs(x) === 2 && fault !== 'kings' ? 2 : 0)] |= bit;
  }
  return m;
}

/** The different first steps of a list of our moves: [{from, to, cap}] (cap = captured square or -1). */
function firstSteps(moves) {
  const seen = new Map();
  for (const m of moves) { const k = m.path[0] * 32 + m.path[1]; if (!seen.has(k)) seen.set(k, { from: m.path[0], to: m.path[1], cap: m.caps.length ? m.caps[0] : -1 }); }
  return [...seen.values()];
}
/** Plays one step on `board` in place; true when the same piece must jump on. */
function step(board, side, s) {
  const p = board[s.from], crown = Math.abs(p) === 1 && G.row[s.to] === (side === 0 ? 0 : 7);
  board[s.from] = 0; if (s.cap >= 0) board[s.cap] = 0;
  board[s.to] = crown ? p * 2 : p;
  return s.cap >= 0 && !crown && R.genCaptures(V, G, board, side).some(m => m.path[0] === s.to);
}
/** Counts the way Marcher's own counter does: one jump at a time, the same side again while the piece can jump on. */
export function stepCount(board, side, depth) {
  if (!depth) return 1;
  let n = 0;
  for (const s of firstSteps(R.genMoves(V, board.slice(), side))) {
    const b = board.slice(), again = step(b, side, s);
    n += stepCount(b, again ? side : 1 - side, depth - 1);
  }
  return n;
}

/** Reads the engine once; `await fresh()` gives a new engine with empty memory (one for each game). */
export function loadMarcher(dir, dbDir) {
  const create = require(path.resolve(dir, 'marcher.js'));
  const wasmBinary = readFileSync(path.join(dir, 'marcher.wasm'));
  const db = !dbDir ? [] : readdirSync(dbDir).map(n => /^(wld|dtw)_(\d)(\d)(\d)(\d)\.bin$/.exec(n)).filter(Boolean)
    .map(m => ({ dtw: m[1] === 'dtw' ? 1 : 0, k: m.slice(2, 6).map(Number), bytes: readFileSync(path.join(dbDir, m[0])) }));
  if (dbDir && !db.length) throw new Error('no endgame tables in ' + dbDir);
  return async function fresh() {
    const M = await create({ wasmBinary });
    for (const e of db) {
      const at = M._endgame_db_alloc_slice(...e.k, e.dtw, e.bytes.length);
      if (!at) throw new Error('endgame table refused: ' + e.k.join(''));
      M.HEAPU8.set(e.bytes, at);
    }
    return M;
  };
}

const u64 = (lo, hi) => (hi >>> 0) * 4294967296 + (lo >>> 0);
/** One search: {from, to} as our squares, score for the side to move, depth, nodes. */
export function search(M, board, side, seconds, depth, forced, fault) {
  const k = masks(board, fault);
  M._wasm_search(k[0], k[1], k[2], k[3], (fault === 'side' ? 1 - side : side) + 1, seconds, depth, forced < 0 ? -1 : bitOf(forced));
  const at = M._wasm_result_ptr() >> 2, r = M.HEAP32.slice(at, at + 12);
  const a = sqOf(r[0]), b = sqOf(r[1]);
  return { from: fault === 'swap' ? b : a, to: fault === 'swap' ? a : b, score: r[2], depth: r[3], nodes: u64(r[5], r[6]) };
}

/** A whole move for the state `st`: one of our own legal moves. `seconds` is the budget of the whole move. */
export function choose(M, st, seconds, depth = 50, fault) {
  let left = R.legal(st), forced = -1, i = 0, nodes = 0;
  const board = st.board.slice(), where = () => ` (side ${st.turn}, ${R.posKey(st.board, st.turn)})`;
  const k = masks(board, fault), count = M._wasm_perft(k[0], k[1], k[2], k[3], (fault === 'side' ? 1 - st.turn : st.turn) + 1, 1);
  const ours = firstSteps(left).length;
  if (count !== ours) throw new Error(`bridge: Marcher counts ${count} steps, we count ${ours}` + where());
  if (left.length === 1) return { move: left[0], forced: true, nodes: 0, depth: 0 };
  const t0 = performance.now();
  let first = null;
  for (;;) {
    const s = search(M, board, st.turn, Math.max(0.005, seconds - (performance.now() - t0) / 1000), depth, fault === 'nopin' ? -1 : forced, fault);
    nodes += s.nodes; first = first || s;
    left = left.filter(m => m.path[i] === s.from && m.path[i + 1] === s.to);
    if (!left.length) throw new Error('bridge: step not legal here' + where());
    i++;
    if (left.length === 1) return { move: left[0], nodes, depth: first.depth, score: first.score };
    step(board, st.turn, { from: s.from, to: s.to, cap: left[0].caps[i - 1] });
    forced = s.to;
  }
}
