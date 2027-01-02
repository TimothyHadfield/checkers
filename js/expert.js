/* The Expert level in American checkers: Marcher (see NOTICE), a search with a small trained net. js/expert-worker.js runs
   it. Every move it names must be one of our own legal moves (js/rules.js), anything else is a failure, and a failure is
   an error the page shows: no other level ever plays for it. The other rule sets keep the Expert of js/engine.js.

   Ours:     squares 0..31 row by row from the top; 1/2 = side 0 man/king (moves up), -1/-2 = side 1.
   Marcher:  four 64-bit masks (men 1, men 2, kings 1, kings 2), bit = row * 8 + column. Player 1 moves up. It answers one
             step at a time: in a multiple jump it is asked again with the jumping piece's square.

   Our rules decide the game, and Marcher doesn't know two things, so player() below looks after them:
   - 40 moves each of kings only, no jump = draw. Near that limit a lead is worth less the closer it is, so the side that
     leads moves a man while that still wins, and the side that is behind doesn't start the count again.
   - a move that makes the draw at once: never while ahead if something else still wins, always while behind. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.CkExpert = factory(root.CkRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  const V = R.V('american'), G = R.geo(8);
  const bitOf = s => G.rc[s][0] * 8 + G.rc[s][1], sqOf = b => G.idx[b];
  // Seconds for one whole move, and for the extra look at single moves (openings, draws near). Time, not positions: the
  // program has no other budget. On a device four times slower than the one it was measured on, 0.7 s still searches
  // more than the 98,000 positions a move of the measured games (docs/marcher-plan.md).
  const SECONDS = 0.7, LOOK = 0.5;
  const EDGE = 30;                                  // a lead worth playing for, in hundredths of a man
  const PROVEN = 2000, WIN = 4000;                  // Marcher's scores: above PROVEN = a won game, WIN - moves to the win
  const NEAR = 30;                                  // half-moves before the king-move limit at which it starts to matter
  const VARY_PLIES = 8, VARY = 10;                  // as js/levels.js: not the same game every time

  function masks(board) {
    const m = [0n, 0n, 0n, 0n];
    for (let s = 0; s < 32; s++) { const x = board[s]; if (x) m[(x < 0 ? 1 : 0) + (Math.abs(x) === 2 ? 2 : 0)] |= 1n << BigInt(bitOf(s)); }
    return m;
  }
  function search(M, board, side, seconds, depth, forced) {
    const k = masks(board);
    M._wasm_search(k[0], k[1], k[2], k[3], side + 1, seconds, depth, forced < 0 ? -1 : bitOf(forced));
    const at = M._wasm_result_ptr() >> 2, r = M.HEAP32.slice(at, at + 12);
    return { from: sqOf(r[0]), to: sqOf(r[1]), score: r[2], depth: r[3], nodes: (r[6] >>> 0) * 4294967296 + (r[5] >>> 0) };
  }
  /** Marcher's own whole move, exactly as it was measured (choose() in tests/marcher-bridge.mjs). */
  function choose(M, st, seconds, depth) {
    let left = R.legal(st), forced = -1, i = 0, nodes = 0, first = null;
    const board = st.board.slice(), t0 = performance.now();
    if (left.length === 1) return { move: left[0], forced: true, nodes: 0, depth: 0, score: 0 };
    for (;;) {
      const s = search(M, board, st.turn, Math.max(0.005, seconds - (performance.now() - t0) / 1000), depth, forced);
      nodes += s.nodes; first = first || s;
      left = left.filter(m => m.path[i] === s.from && m.path[i + 1] === s.to);
      if (!left.length) throw new Error('expert: its move is not legal here');
      i++;
      if (left.length === 1) return { move: left[0], nodes, depth: first.depth, score: first.score };
      const p = board[s.from], cap = left[0].caps[i - 1];
      board[s.from] = 0; board[cap] = 0; board[s.to] = p;
      forced = s.to;
    }
  }

  /** One running copy of Marcher: think(st) gives { move, score, nodes, depth, why }. */
  function player(M) {
    let last = null;                                // the game it remembers: { start, moves }, null = its memory is mixed up
    const posOfKey = k => ({ turn: +k[0], board: k.slice(2).split('').map(c => 'kmeMK'.indexOf(c) - 2) });
    /** Marcher remembers the positions it was asked about, to see repetitions. After an undo, a reload or a look at
        single moves: forget them (a board with fewer checkers, then more, is a new game to it) and show it this game's. */
    function remember(st) {
      const one = new Array(32).fill(0); one[13] = 2;
      search(M, one, 0, 0.001, 1, -1);
      for (const k of st.reps.slice(0, -1)) { const p = posOfKey(k); if (p.turn === st.turn) search(M, p.board, p.turn, 0.001, 1, -1); }
    }
    const goesOn = st => !!last && last.start === JSON.stringify(st.start) && last.moves.length < st.moves.length && last.moves.every((m, i) => R.samePath(m, st.moves[i]));
    function think(st, o) {
      o = o || {};
      const ms = R.legal(st), me = st.turn, rnd = o.random || Math.random;
      if (ms.length === 1) return { move: ms[0], score: 0, nodes: 0, depth: 0, why: 'only' };
      if (!goesOn(st)) remember(st);
      last = { start: JSON.stringify(st.start), moves: st.moves.slice() };
      const r = choose(M, st, o.seconds || SECONDS, o.depth || 50), out = (move, why) => Object.assign({}, r, { move, why });
      if (o.plain) return out(r.move, 'plain');
      const after = m => R.act(Object.assign({}, st, { offer: -1 }), me, { path: m.path });
      const isDraw = s => !!s.result && s.result.winner === null;
      const all = ms.map(m => ({ m, next: after(m) })), mine = all.find(x => R.samePath(x.m.path, r.move.path)), rest = all.filter(x => x !== mine);
      /** Worth of each of these moves for the side to move, from a short look at the position after it. */
      const look = list => {
        last = null;
        const each = (o.look || LOOK) / list.length;
        return list.map(x => ({ x, v: x.next.result ? (x.next.result.winner === null ? 0 : x.next.result.winner === me ? WIN : -WIN) : -search(M, x.next.board, x.next.turn, each, o.depth || 50, -1).score })).sort((a, b) => b.v - a.v);
      };
      const caps = r.move.caps.length > 0;
      // the opening: any move as good as the best, so that one lost game can't be repeated move by move
      if (st.ply < VARY_PLIES && !caps && !o.depth && !o.fixed) {
        const v = look(all), good = v.filter(y => y.v >= v[0].v - VARY);
        if (good.some(y => y.x === mine)) return out(good[Math.floor(rnd() * good.length)].x.m, 'vary');
        return out(r.move, 'best');
      }
      // a draw on the board at once
      if (r.score < -EDGE) { const d = all.find(x => isDraw(x.next)); if (d) return out(d.m, 'takes the draw'); }
      if (r.score > EDGE && isDraw(mine.next)) {
        const others = rest.filter(x => !isDraw(x.next));
        if (others.length) { const b = look(others)[0]; if (b.v > 0) return out(b.x.m, 'avoids the draw'); }
        return out(r.move, 'best');
      }
      // the king-move limit is near
      const togo = V.kingLimit - st.kq, sure = Math.abs(r.score) > PROVEN && WIN - Math.abs(r.score) < togo;
      if (togo <= NEAR && !caps && !sure) {
        const fade = togo / NEAR, quiet = mine.next.kq > 0;
        if (r.score > EDGE && quiet) {
          const men = rest.filter(x => x.next.kq === 0);
          if (men.length) { const b = look(men)[0]; if (b.v > EDGE && b.v > r.score * fade) return out(b.x.m, 'starts the count again'); }
        } else if (r.score < -EDGE && !quiet) {
          const kings = rest.filter(x => x.next.kq > 0);
          if (kings.length) { const b = look(kings)[0]; if (b.v * fade > r.score && b.v > -PROVEN) return out(b.x.m, 'keeps the count'); }
        }
      }
      return out(r.move, 'best');
    }
    return { think };
  }

  /* ------------------------------------------------------------------ the page's side: a worker that is made when needed */
  const WORKER = 'js/expert-worker.js?v=2', MOVE_MS = 20000, LOAD_MS = 30000;   // 111 KB in 30 s: a slow phone connection still makes it
  function create(start, loadMs) {
    let w = null, loading = null, seq = 0;
    const waiting = new Map();
    function fail(err) {                            // everything waiting fails; the next load() starts afresh
      const all = [...waiting.values()];
      if (w) w.terminate();
      w = null; loading = null; waiting.clear();
      all.forEach(x => { clearTimeout(x.timer); x.rej(err); });
    }
    function ask(msg, ms) {
      return new Promise((res, rej) => {
        const id = ++seq;
        waiting.set(id, { res, rej, timer: ms ? setTimeout(() => fail(new Error('expert: no answer')), ms) : 0 });
        w.postMessage(Object.assign({ id }, msg));
      });
    }
    function load() {
      if (loading) return loading;
      try {
        w = start();
        w.onmessage = e => {
          const d = e.data || {}, x = waiting.get(d.id);   // Marcher also sends its own progress notes: no id
          if (!x) return;
          if (d.error) return fail(new Error(d.error));
          waiting.delete(d.id); clearTimeout(x.timer); x.res(d.r);
        };
        w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); fail(new Error('expert: ' + (e && e.message || 'worker'))); };
      } catch (e) { w = null; return Promise.reject(e); }
      loading = ask({ load: true }, loadMs || LOAD_MS);
      return loading;
    }
    const run = (state, opts) => load().then(() => ask({ state, opts }, MOVE_MS)).then(r => {
      const move = r && r.move && R.findMove(Object.assign({}, state, { offer: -1 }), r.move.path);
      if (!move) { const e = new Error('expert: its move is not legal here'); fail(e); throw e; }
      return Object.assign({}, r, { move });
    });
    return { load, run };
  }
  const page = typeof window !== 'undefined' ? create(() => new Worker(WORKER)) : null;
  return { masks, search, choose, player, create, SECONDS, LOOK, load: () => page.load(), run: (st, o) => page.run(st, o) };
});
