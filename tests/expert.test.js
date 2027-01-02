/* The Expert of American checkers (js/expert.js, js/marcher/): the care for our draw rules with a pretend Marcher, what
   happens when it fails, the files, and the real program against the measured player's answer sheet.
   CK_EXPERT=<copy> tests another copy of js/expert.js. The program itself runs only where EXPERT_RUN=1 is set (GitHub)
   and in the browser test: outside code is not run on the laptop. */
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const R = require('../js/rules.js'), L = require('../js/levels.js');
const X = require(process.env.CK_EXPERT || '../js/expert.js');
const dir = path.join(__dirname, '../js/marcher');
const sheet = JSON.parse(fs.readFileSync(path.join(__dirname, 'expert-positions.json'), 'utf8'));
const G = R.geo(8), bit = s => G.rc[s][0] * 8 + G.rc[s][1];

/** A Marcher that plays `first` and values a position after a move with worth(board), for the side `me`. */
function pretend(me, score, first, worth) {
  const M = { HEAP32: new Int32Array(64), asked: [], _wasm_result_ptr: () => 0, _wasm_search(a, b, c, d, pl, sec, depth) {
    if (sec <= 0.001) { M.asked.push('memory'); return; }
    const board = new Array(32).fill(0); [a, b, c, d].forEach((m, i) => { for (let s = 0; s < 32; s++) if (m >> BigInt(bit(s)) & 1n) board[s] = [1, -1, 2, -2][i]; });
    M.asked.push({ board, side: pl - 1, sec });
    const f = typeof first === 'function' ? first(board) : first;
    M.HEAP32.set(pl - 1 === me ? [bit(f[0]), bit(f[1]), score, 5] : [0, 0, -worth(board), 5]);
  } };
  return M;
}
// side 0: a king on 22 and a man on 21, side 1: a king on 3; `kq` king moves played, `me` to move
const at = (kq, extra) => Object.assign(R.newGame('american', { board: Array.from({ length: 32 }, (_, s) => ({ 22: 2, 21: 1, 3: -2 })[s] || 0), turn: 0 }), { kq, ply: 100 }, extra);
const moveOf = (st, king) => R.legal(st).find(m => (Math.abs(st.board[m.path[0]]) === 2) === king).path;
const isMan = (st, r) => st.board[r.move.path[0]] === 1;

test('ahead with the king-move limit near, it moves a man if that still wins; far from it, it plays Marcher\'s move', () => {
  for (const [kq, worth, man] of [[10, 150, false], [70, 150, true], [70, 10, false], [78, 60, true]]) {
    const st = at(kq), M = pretend(0, 200, moveOf(st, true), () => worth);
    assert.equal(isMan(st, X.player(M).think(st)), man, `after ${kq} king moves, man move worth ${worth}`);
  }
});
test('behind with the limit near, it keeps moving the king; a won game in sight is played out', () => {
  let st = at(70), M = pretend(0, -200, moveOf(st, false), () => -210);
  assert.equal(isMan(st, X.player(M).think(st)), false);
  st = at(10); M = pretend(0, -200, moveOf(st, false), () => -210);
  assert.equal(isMan(st, X.player(M).think(st)), true);
  st = at(70); M = pretend(0, 4000 - 5, moveOf(st, true), () => 3900);
  assert.equal(isMan(st, X.player(M).think(st)), false, 'wins in 5, 10 half-moves are left');
});
test('a draw on the board at once: refused while ahead, taken while behind', () => {
  const ahead = at(79), M = pretend(0, 200, moveOf(ahead, true), () => 60);
  const r = X.player(M).think(ahead);
  assert.equal(R.act(ahead, 0, { path: r.move.path }).result, null); assert.equal(r.why, 'avoids the draw');
  const behind = at(79), r2 = X.player(pretend(0, -200, moveOf(behind, false), () => -300)).think(behind);
  assert.equal(R.act(behind, 0, { path: r2.move.path }).result.reason, 'kingmoves');
  // the same position for the third time
  const rep = at(8), key = R.posKey(R.act(rep, 0, { path: moveOf(rep, true) }).board, 1);
  rep.reps = [key, rep.reps[0], key, rep.reps[0]];
  const r3 = X.player(pretend(0, 200, moveOf(rep, true), () => 100)).think(rep);
  assert.equal(R.act(rep, 0, { path: r3.move.path }).result, null);
  const r4 = X.player(pretend(0, -200, moveOf(rep, false), () => -300)).think(rep);
  assert.equal(R.act(rep, 0, { path: r4.move.path }).result.reason, 'repetition');
});
test('the opening varies between equally good moves and never takes a worse one', () => {
  const st = R.newGame('american'), good = R.legal(st).slice(0, 3), keys = good.map(m => R.posKey(R.act(st, 0, { path: m.path }).board, 1));
  const seen = new Set();
  for (let i = 0; i < 30; i++) { const M = pretend(0, 5, good[0].path, b => keys.includes(R.posKey(b, 1)) ? 5 : -20); seen.add(X.player(M).think(st, { random: () => i / 30 }).move.path.join()); }
  assert.deepEqual([...seen].sort(), good.map(m => m.path.join()).sort());
});
test('after an undo or a reload its memory is made afresh from this game; in a running game it is left alone', () => {
  const st = at(4), M = pretend(0, 0, b => R.genMoves(R.V('american'), b, 0).find(m => b[m.path[0]] === 2).path, () => 0), P = X.player(M), memory = () => M.asked.filter(x => x === 'memory').length;
  st.reps = [st.reps[0], '1:' + st.reps[0].slice(2), st.reps[0]];
  P.think(st); assert.equal(memory(), 2, 'forget, then the one earlier position of its own');
  const go = (s, king) => R.act(s, s.turn, { path: (king ? moveOf(s, true) : R.legal(s)[0].path) });
  P.think(go(go(st, true), true)); assert.equal(memory(), 2);
  P.think(st); assert.ok(memory() > 2);
});
test('which games it plays: Expert in American checkers, nothing else', () => {
  for (const v of R.VARIANT_IDS) for (const l of L.LEVELS) assert.equal(L.isMarcher(l.id, R.newGame(v)), v === 'american' && l.name === 'Expert', v + ' ' + l.name);
});
test('a failed load is an error and the next try starts afresh; an illegal answer is refused', async () => {
  let answer = { error: 'no file' }, made = 0;
  const x = X.create(() => { made++; const w = { terminate() {}, postMessage(m) { setTimeout(() => { w.onmessage({ data: { type: 'progress', depth: 1 } }); w.onmessage({ data: Object.assign({ id: m.id }, m.load && !answer.error ? { r: true } : answer) }); }); } }; return w; });
  const st = R.newGame('american');
  await assert.rejects(x.run(st), /no file/);
  answer = { r: { move: { path: [20, 11] } } };
  await assert.rejects(x.run(st), /not legal/);
  answer = { r: { move: { path: R.legal(st)[2].path } } };
  assert.deepEqual((await x.run(st)).move, R.legal(st)[2]);
  assert.equal(made, 3);
});
test('a download that never ends is an error, and the next try starts afresh', async () => {
  let made = 0, answers = false; const x = X.create(() => { made++; const w = { terminate() {}, postMessage(m) { if (answers) setTimeout(() => w.onmessage({ data: { id: m.id, r: true } })); } }; return w; }, 50);
  await assert.rejects(x.load(), /no answer/); answers = true; await x.load(); assert.equal(made, 2);
});
test('the files are the measured program, with its notices', () => {
  const sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex');
  const want = JSON.parse(fs.readFileSync(path.join(__dirname, 'marcher-run.json'), 'utf8')).sha256, worker = fs.readFileSync(path.join(__dirname, '../js/expert-worker.js'), 'utf8');
  for (const f of ['marcher.js', 'marcher.wasm']) { assert.equal(sha(f), want[f]); assert.ok(worker.includes(f + '?v=' + want[f].slice(0, 8))); }
  const sums = Object.fromEntries(fs.readFileSync(path.join(dir, 'SHA256SUMS'), 'utf8').trim().split(/\r?\n/).map(l => l.split(/\s+/).reverse()));
  assert.deepEqual(Object.keys(sums).sort(), fs.readdirSync(dir).filter(f => f !== 'SHA256SUMS').sort(), 'the list names every file here and no other');
  for (const f in sums) assert.equal(sha(f), sums[f], f);
  const notice = fs.readFileSync(path.join(__dirname, '../NOTICE'), 'utf8');
  assert.match(notice, /Copyright \(c\) 2023-2026 Collin Kees/); assert.match(notice, /Emscripten/);
});
test('the shipped program plays what the measured player played', { skip: !process.env.EXPERT_RUN && 'runs on GitHub and in the browser test' }, async () => {
  const create = require('../js/marcher/marcher.js');
  assert.ok(sheet.length >= 40);
  for (const row of sheet) {
    const r = X.player(await create()).think(R.newGame('american', { board: row.b, turn: row.t }), { depth: 11, seconds: 1e9, plain: true });
    assert.deepEqual([r.move.path, r.score, r.nodes], [row.p, row.s, row.n]);
  }
});
