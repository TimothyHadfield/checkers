/* Break the code on purpose and check that the tests notice.
   node tools/mutants.js  -> copies js/ and tests/ into a temp folder once per mutation, runs the suite there,
   and prints which tests failed. Every mutation must make at least one test fail. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

const MUTANTS = [
  ['jumps optional in American', 'js/rules.js', "crownEnd: true, mandatory: true,\n      sides: ['Black', 'White']", "crownEnd: true, mandatory: false,\n      sides: ['Black', 'White']"],
  ['crowning does not end the move', 'js/rules.js', 'if (v.crownEnd) emit(true, wasMan);', 'if (v.crownEnd) dfs(l, true, wasMan);'],
  ['no majority rule', 'js/rules.js', 'if (v.majority && res.length) {', 'if (false && res.length) {'],
  ['repetition needs 4', 'js/rules.js', "if (n >= 3) { st.result = { winner: null, reason: 'repetition' }", "if (n >= 4) { st.result = { winner: null, reason: 'repetition' }"],
  ['40-move rule off by one', 'js/rules.js', "notation: 'num', kingLimit: 80, endgame: 'none',\n      blurb: '8", "notation: 'num', kingLimit: 82, endgame: 'none',\n      blurb: '8"],
  ['FMJD 16-move rule too long', 'js/rules.js', "offer('16', 32, false)", "offer('16', 34, false)"],
  ['CBJD main-diagonal rule missing', 'js/rules.js', "offer('main', 10, false)", "offer('main', 0, false)"],
  ['capture notation wrong', 'js/rules.js', "(v.notation === 'alg' ? ':' : 'x')", "(v.notation === 'alg' ? 'x' : 'x')"],
  ['engine evaluation blind', 'js/engine.js', 'function evaluate(side) {', 'function evaluate(side) { return 0;'],
  // the Expert: js/expert.js, with its own tests only
  ['Expert: no man move near the king-move limit', 'js/expert.js', 'r.score > EDGE && quiet', 'false && quiet'],
  ['Expert: behind, it lets the count start again', 'js/expert.js', 'r.score < -EDGE && !quiet', 'false'],
  ['Expert: a sure win is given up for the count', 'js/expert.js', '&& !sure', ''],
  ['Expert: ahead, it takes a draw', 'js/expert.js', 'r.score > EDGE && isDraw(mine.next)', 'false'],
  ['Expert: behind, it misses a draw', 'js/expert.js', 'if (r.score < -EDGE) {', 'if (false) {'],
  ['Expert: always the same opening', 'js/expert.js', 'good[Math.floor(rnd() * good.length)]', 'good[0]'],
  ['Expert: any opening move will do', 'js/expert.js', 'y.v >= v[0].v - VARY', 'true'],
  ['Expert: after an undo it keeps its old memory', 'js/expert.js', 'if (!goesOn(st)) remember(st);', ''],
  ['Expert: an illegal answer is played', 'js/expert.js', 'if (!move) {', 'if (false) {'],
  ['Expert: after a failed load it never tries again', 'js/expert.js', 'w = null; loading = null; waiting.clear();', 'w = null; waiting.clear();'],
  ['Expert: a stalled download waits for ever', 'js/expert.js', 'loadMs || LOAD_MS', '0'],
  ['online seats ignore the swap', 'js/online-game.js', 'const sideOf = (state, seat) => (seat ^ (state.swap ? 1 : 0));', 'const sideOf = (state, seat) => seat;'],
];

let bad = 0;
const only = process.argv[2]; // optional: run only mutations whose name contains this text, or a share: 1/3, 2/3, 3/3
const share = /^(\d+)\/(\d+)$/.exec(only || '');
const wanted = (m, i) => share ? i % share[2] === share[1] - 1 : !only || m[0].includes(only);
for (const [name, file, from, to] of [['nothing broken', 'js/expert.js', '', '']].concat(MUTANTS.filter(wanted))) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-mut-'));
  fs.copyFileSync(path.join(ROOT, 'NOTICE'), path.join(dir, 'NOTICE'));
  for (const sub of ['js', 'tests']) fs.cpSync(path.join(ROOT, sub), path.join(dir, sub), { recursive: true });
  const f = path.join(dir, file);
  const src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  if (!src.includes(from)) { console.log('SKIP (pattern not found): ' + name); bad++; continue; }
  fs.writeFileSync(f, src.replace(from, to));
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...(file === 'js/expert.js' ? ['--test-timeout=60000'] : []), file === 'js/expert.js' ? 'tests/expert.test.js' : 'tests/*.test.*'], { cwd: dir, encoding: 'utf8', timeout: file === 'js/expert.js' ? 150000 : 600000 });   // a fault that makes a test wait for ever is caught by the time limit
  const out = (r.stdout || '') + (r.stderr || '');
  const failed = [...new Set(out.split('\n').filter(l => /^\s*✖/.test(l) && !/failing tests/.test(l)).map(l => l.replace(/^\s*✖\s*/, '').replace(/\s*\(\d.*$/, '')))];
  if (!from) { if (r.status) { console.log('the tests fail with nothing broken: ' + failed.join(' | ')); process.exit(1); } fs.rmSync(dir, { recursive: true, force: true }); continue; }
  if (r.error && r.error.code === 'ETIMEDOUT') failed.push('time limit');
  if (!failed.length) bad++;
  console.log((failed.length ? 'CAUGHT ' : 'MISSED ') + name + (failed.length ? ' -> ' + failed.join(' | ') : ''));
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(bad ? bad + ' mutation(s) not caught' : 'all mutations run were caught');
process.exit(bad ? 1 : 0);
