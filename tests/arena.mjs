/* Arena: complete games between two computer players with the real rules, seeded and repeatable.
   node tests/arena.mjs [--a new] [--b base] [--games 40] [--variant american] [--threads 2] [--seed 1]
                        [--open 4] [--scale 1] [--aopts JSON] [--bopts JSON] [--maxply 300] [--verbose]
                        [--out games.jsonl]   (one line per finished game, so a stopped run keeps its games)
   node tests/arena.mjs --sum a.jsonl b.jsonl ...   adds up the --out files of several runs

   Players (--a / --b):
     base        the frozen Expert of 2026-12-01 (tests/baseline-ai.js, 450,000 nodes a move)
     new         today's strongest level from js/levels.js, played by js/engine.js
     new:4       level 4 (any level id) from js/levels.js
     path.js     any other engine file with the same think(state, opts) API (give its budget in --aopts/--bopts)
   --aopts / --bopts  JSON merged over that player's options, e.g. --aopts "{\"nodes\":100000}"
   --scale     multiplies both players' node budgets (0.1 = a quick look; 1 = the real thing)

   Fairness: every opening (random legal moves for --open plies, from the seed) is played twice with the
   colours swapped; each player has its own engine instance and its own memory; budgets are nodes, not time,
   so the result does not depend on how busy the laptop is. A draw counts as half. The 95% interval is taken
   over opening pairs (the two games of a pair are not independent).
   `--a base --b base` must come out even: that is the check that the arena itself is fair.
   Laptop load: 2 threads by default. A full-budget Expert game takes 1 to 2 minutes, so about 14 games
   fit in 10 minutes: run several seeds (--seed 1, 2, 3 ...) and add the results up, or use --scale 0.1
   (100 games in about 10 minutes) for a quick look while developing. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const R = require('../js/rules.js');

function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a fresh engine instance (its own tables), even when both players use the same file
function fresh(file) {
  const full = require.resolve(path.resolve(root, file));
  delete require.cache[full];
  const E = require(full);
  delete require.cache[full];
  return E;
}
function makePlayer(spec, extra, scale) {
  let E, optsFor, name;
  // tuning: {"wfile":"weights.json"} loads evaluation weights for the strong search from a file
  if (extra && extra.wfile) { extra = Object.assign({}, extra, { w: JSON.parse(require('node:fs').readFileSync(extra.wfile, 'utf8')) }); delete extra.wfile; }
  if (spec === 'base') {
    E = fresh('tests/baseline-ai.js');
    optsFor = (st, seed) => E.BASELINE.optsFor(st, seed);
    name = 'base (' + E.BASELINE.name + ')';
  } else if (spec === 'new' || /^new:\d$/.test(spec)) {
    E = fresh('js/engine.js');
    const lf = require.resolve('../js/levels.js');
    delete require.cache[lf];
    const L = require(lf);
    const id = spec === 'new' ? L.LEVELS[L.LEVELS.length - 1].id : +spec.slice(4);
    optsFor = (st, seed) => L.optsFor(id, st, seed);
    name = 'new (' + L.byId(id).name + ', js/engine.js)';
  } else {
    E = fresh(spec);
    optsFor = (st, seed) => ({ seed });
    name = spec;
  }
  return {
    name, E,
    opts(st, seed) {
      const o = Object.assign(optsFor(st, seed), extra || {});
      if (o.nodes && scale !== 1) o.nodes = Math.max(200, Math.round(o.nodes * scale));
      return o;
    },
  };
}

function playGame(cfg, A, B, pair, aFirst) {
  const r = rng(cfg.seed * 7919 + pair);
  let st = R.newGame(cfg.variant);
  for (let i = 0; i < cfg.open && !st.result; i++) { const ms = R.legal(st); st = R.act(st, st.turn, { path: ms[Math.floor(r() * ms.length)].path }); }
  A.E.clearTT(); B.E.clearTT();
  const stat = [{ ms: 0, n: 0, max: 0, depth: 0 }, { ms: 0, n: 0, max: 0, depth: 0 }]; // [A, B]
  let ply = 0;
  while (!st.result && ply < cfg.maxply) {
    const isA = aFirst === (st.turn === 0);
    const P = isA ? A : B;
    const t = Date.now();
    // each player gets its own random stream (so the same computer against itself is not a mirror match)
    const out = P.E.think(st, P.opts(st, (cfg.seed * 1000003 + pair * 1009 + ply + (isA ? 0 : 500009)) | 0));
    const dt = Date.now() - t;
    if (!out.forced) { const s = stat[isA ? 0 : 1]; s.ms += dt; s.n++; s.depth += out.depth; if (dt > s.max) s.max = dt; }
    if (!out.move || !R.findMove(st, out.move.path)) throw new Error(P.name + ' played an illegal move at ply ' + st.ply);
    st = R.act(st, st.turn, { path: out.move.path });
    ply++;
  }
  const w = st.result ? st.result.winner : null;
  const aSide = aFirst ? 0 : 1;
  const score = w == null ? 0.5 : w === aSide ? 1 : 0;
  return { score, plies: st.ply, reason: st.result ? st.result.reason : 'maxply', stat };
}

function args() {
  const o = { a: 'new', b: 'base', games: 40, variant: 'american', threads: 2, seed: 1, open: 4, scale: 1, maxply: 300, aopts: null, bopts: null, verbose: false, out: '' };
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    const k = v[i].replace(/^--/, '');
    if (k === 'verbose') { o.verbose = true; continue; }
    const val = v[++i];
    if (k === 'aopts' || k === 'bopts') o[k] = JSON.parse(val);
    else if (['games', 'threads', 'seed', 'open', 'scale', 'maxply'].includes(k)) o[k] = Number(val);
    else o[k] = val;
  }
  o.games += o.games % 2; // whole pairs
  return o;
}

if (!isMainThread) {
  const { cfg, jobs } = workerData;
  const A = makePlayer(cfg.a, cfg.aopts, cfg.scale), B = makePlayer(cfg.b, cfg.bopts, cfg.scale);
  for (const j of jobs) parentPort.postMessage(Object.assign({ pair: j.pair, aFirst: j.aFirst }, playGame(cfg, A, B, j.pair, j.aFirst)));
  parentPort.postMessage({ done: true, names: [A.name, B.name] });
} else if (process.argv[2] === '--sum') {
  // add up the --out files of several runs: node tests/arena.mjs --sum a.jsonl b.jsonl ...
  const pairs = new Map(); let w = 0, d = 0, l = 0;
  for (const f of process.argv.slice(3)) for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const m = JSON.parse(line), key = f + ':' + m.seed + ':' + m.pair;
    const p = pairs.get(key) || []; p.push(m.score); pairs.set(key, p);
  }
  const ps = [...pairs.values()].filter(p => p.length === 2);
  for (const p of ps) for (const s of p) { if (s === 1) w++; else if (s === 0) l++; else d++; }
  const xs = ps.map(p => (p[0] + p[1]) / 2), mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, xs.length - 1)), half = 1.96 * sd / Math.sqrt(xs.length);
  const pct = x => (x * 100).toFixed(1) + '%';
  console.log(ps.length * 2 + ' games in complete pairs: A wins ' + w + ', draws ' + d + ', B wins ' + l + '  ->  A scores ' + pct(mean) + '  (95% interval ' + pct(Math.max(0, mean - half)) + ' to ' + pct(Math.min(1, mean + half)) + ')');
} else {
  const cfg = args();
  if (!R.VARIANTS[cfg.variant]) { console.error('Unknown variant ' + cfg.variant); process.exit(1); }
  const jobs = [];
  for (let g = 0; g < cfg.games; g++) jobs.push({ pair: g >> 1, aFirst: g % 2 === 0 });
  const threads = Math.max(1, Math.min(cfg.threads, jobs.length / 2));
  // both games of a pair go to the same thread, so a pair is always complete
  const buckets = Array.from({ length: threads }, () => []);
  jobs.forEach(j => buckets[j.pair % threads].push(j));
  const pairs = new Map();
  const tot = { w: 0, d: 0, l: 0, plies: 0, maxply: 0, first: 0, firstN: 0 };
  const stat = [{ ms: 0, n: 0, max: 0, depth: 0 }, { ms: 0, n: 0, max: 0, depth: 0 }];
  let live = threads, n = 0, names = [cfg.a, cfg.b];
  const t0 = Date.now();
  for (const b of buckets) {
    const w = new Worker(new URL(import.meta.url), { workerData: { cfg, jobs: b } });
    w.on('message', m => {
      if (m.done) { names = m.names; if (--live === 0) finish(); return; }
      n++;
      if (cfg.out) fs.appendFileSync(cfg.out, JSON.stringify({ seed: cfg.seed, pair: m.pair, aFirst: m.aFirst, score: m.score, plies: m.plies, reason: m.reason }) + '\n');
      if (m.score === 1) tot.w++; else if (m.score === 0) tot.l++; else tot.d++;
      tot.plies += m.plies; if (m.reason === 'maxply') tot.maxply++;
      // score of whoever moved first (side 0): shows how much the opening itself decides
      tot.first += m.aFirst ? m.score : 1 - m.score; tot.firstN++;
      for (let i = 0; i < 2; i++) { stat[i].ms += m.stat[i].ms; stat[i].n += m.stat[i].n; stat[i].depth += m.stat[i].depth; stat[i].max = Math.max(stat[i].max, m.stat[i].max); }
      const p = pairs.get(m.pair) || []; p.push(m.score); pairs.set(m.pair, p);
      if (cfg.verbose) console.error('pair ' + m.pair + (m.aFirst ? ' A first' : ' B first') + ': A ' + m.score + ' (' + m.reason + ', ' + m.plies + ' plies)');
      else if (n % 10 === 0) console.error(n + '/' + jobs.length + ' games, ' + Math.round((Date.now() - t0) / 1000) + ' s');
    });
    w.on('error', e => { console.error(e); process.exit(1); });
  }
  function finish() {
    const ps = [...pairs.values()].filter(p => p.length === 2).map(p => (p[0] + p[1]) / 2);
    const mean = ps.reduce((a, b) => a + b, 0) / ps.length;
    const sd = Math.sqrt(ps.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, ps.length - 1));
    const half = 1.96 * sd / Math.sqrt(ps.length);
    const pct = x => (x * 100).toFixed(1) + '%';
    const line = s => s.n ? Math.round(s.ms / s.n) + ' ms a move (longest ' + s.max + '), depth ' + (s.depth / s.n).toFixed(1) : 'no moves';
    console.log('Arena: ' + cfg.variant + ', ' + n + ' games (' + ps.length + ' openings of ' + cfg.open + ' random plies, colours swapped), seed ' + cfg.seed + (cfg.scale !== 1 ? ', budgets x' + cfg.scale : ''));
    console.log('A = ' + names[0] + (cfg.aopts ? ' ' + JSON.stringify(cfg.aopts) : ''));
    console.log('B = ' + names[1] + (cfg.bopts ? ' ' + JSON.stringify(cfg.bopts) : ''));
    console.log('A wins ' + tot.w + ', draws ' + tot.d + ', B wins ' + tot.l + '  ->  A scores ' + pct(mean) + '  (95% interval ' + pct(Math.max(0, mean - half)) + ' to ' + pct(Math.min(1, mean + half)) + ')');
    console.log('A: ' + line(stat[0]));
    console.log('B: ' + line(stat[1]));
    console.log('Average game ' + Math.round(tot.plies / n) + ' plies; stopped at the ply cap: ' + tot.maxply + '; the side moving first scored ' + pct(tot.first / tot.firstN) + '; took ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }
}
