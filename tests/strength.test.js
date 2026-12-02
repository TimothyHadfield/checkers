// The stronger Expert of 2026-12-01 (strong search + tuned evaluation) and the Casual search fix.
// Run: node --test "tests/*.test.*"
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/rules.js');
const E = require('../js/engine.js');
const L = require('../js/levels.js');

test('Expert uses the strong search; the other levels keep their old budgets', () => {
  assert.equal(L.byId(5).name, 'Expert');
  assert.equal(L.byId(5).opts.strong, true);
  for (const id of [1, 2, 3, 4]) assert.ok(!L.byId(id).opts.strong, L.byId(id).name);
  assert.deepEqual(L.byId(4).opts, { nodes: 100000 });
  // only where it measured stronger: other rule sets keep the old Expert exactly
  const mid = v => { let st = R.newGame(v); for (let i = 0; i < 10; i++) { const ms = R.legal(st); st = R.act(st, st.turn, { path: ms[0].path }); } return st; };
  assert.equal(L.optsFor(5, mid('american'), 1).strong, true);
  assert.equal(L.optsFor(5, mid('casual'), 1).strong, true);
  for (const v of ['international', 'russian', 'brazilian', 'pool', 'italian', 'spanish', 'flykings']) {
    const o = L.optsFor(5, mid(v), 1);
    assert.ok(!o.strong && o.nodes === 450000, v);
  }
});

test('strong search plays only legal moves in every rule set', () => {
  for (const variant of R.VARIANT_IDS) {
    let st = R.newGame(variant);
    for (let i = 0; i < 30 && !st.result; i++) {
      const r = E.think(st, { nodes: 4000, strong: true, seed: i });
      assert.ok(R.findMove(st, r.move.path), variant + ' ply ' + i);
      const ms = R.legal(st);
      st = R.act(st, st.turn, { path: (i % 3 ? r.move : ms[(i * 13) % ms.length]).path });
    }
  }
});

test('strong search: two kings beat one king (American)', () => {
  const b = new Array(32).fill(0);
  b[13] = 2; b[18] = 2; b[0] = -2;
  let st = R.newGame('american', { board: b, turn: 0 });
  E.clearTT();
  while (!st.result && st.ply < 120) st = R.act(st, st.turn, { path: E.think(st, { nodes: 60000, strong: true }).move.path });
  assert.equal(st.result && st.result.winner, 0, 'won in ' + st.ply + ' plies');
});

test('the fast tuned evaluation equals the feature sum the tuner fits', () => {
  for (const variant of ['american', 'international', 'russian', 'italian']) {
    const w = E.tune.defaultW(variant).map((x, j) => x + ((j * 37) % 23) - 11);
    let st = R.newGame(variant), worst = 0;
    for (let i = 0; i < 200; i++) {
      if (st.result) st = R.newGame(variant);
      const f = E.tune.feat(variant, st.board, st.turn);
      let d = 0;
      for (let j = 0; j < f.length; j++) d += f[j] * w[j];
      worst = Math.max(worst, Math.abs(d - E.tune.linear(variant, st.board, st.turn, Float64Array.from(w))));
      const ms = R.legal(st);
      st = R.act(st, st.turn, { path: ms[(i * 7) % ms.length].path });
    }
    assert.ok(worst < 1e-6, variant + ' differs by ' + worst);
  }
});

test('American Expert has tuned weights; the evaluation is symmetric between the sides', () => {
  const st = R.newGame('american');
  const r = E.think(st, { nodes: 20000, strong: true, multi: true });
  assert.ok(Math.abs(r.score) < 60, 'start position is about level: ' + r.score);
  // the same position seen from the other side (board turned round, colours swapped) scores the same
  let s = R.newGame('american');
  for (let i = 0; i < 9; i++) { const ms = R.legal(s); s = R.act(s, s.turn, { path: ms[(i * 5) % ms.length].path }); }
  const flip = s.board.slice().reverse().map(x => -x);
  const a = E.tune.evalW('american', s.board, s.turn, Float64Array.from(E.tune.weights('american')));
  const b = E.tune.evalW('american', flip, 1 - s.turn, Float64Array.from(E.tune.weights('american')));
  assert.ok(Math.abs(a + b) <= 1, a + ' vs ' + b + ' (rounding may differ by 1)');
});

test('Casual (jumps optional): the search looks past one move', () => {
  // until 2026-12-01 every quiet line came back as "at most alpha", so every move scored as a forced win
  const st = R.newGame('casual');
  const r = E.think(st, { depth: 5, multi: true });
  assert.ok(r.roots.every(x => Math.abs(x.score) < 1000), r.roots.map(x => x.score).join(','));
  assert.ok(new Set(r.roots.map(x => x.score)).size > 1, 'moves are told apart');
});
