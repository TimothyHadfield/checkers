/* Fit the Expert's evaluation weights to self-play results (Texel's method).
   node tools/texel-tune.js <variant> <out.json> <positions.jsonl> [more.jsonl ...]
   Positions come from tools/texel-games.js. Minimises the squared error between each game's result and
   sigmoid(eval / K), starting from the weights that copy the hand-written evaluation. A quarter of the games
   are held out to check the fit is real and not memorised. */
const fs = require('fs');
const E = require('../js/engine.js');
const [variant, out, ...files] = process.argv.slice(2);
const rows = [];
for (const f of files) for (const line of fs.readFileSync(f, 'utf8').split('\n')) if (line.trim()) rows.push(JSON.parse(line));
const w0 = Float64Array.from(E.tune.defaultW(variant));
const P = w0.length;
const n = rows.length;
const F = new Float32Array(n * P), Y = new Float32Array(n), G = new Int32Array(n);
rows.forEach((r, i) => { F.set(E.tune.feat(variant, r.b, r.t), i * P); Y[i] = r.r; G[i] = r.g; });
console.error(n + ' positions, ' + P + ' weights');
const isTest = i => G[i] % 4 === 0; // whole games held out
function scores(w, out) { for (let i = 0; i < n; i++) { let s = 0; const o = i * P; for (let j = 0; j < P; j++) s += F[o + j] * w[j]; out[i] = s; } }
const S = new Float64Array(n);
function loss(K, test) {
  let e = 0, c = 0;
  for (let i = 0; i < n; i++) { if (isTest(i) !== test) continue; const p = 1 / (1 + Math.exp(-S[i] / K)); e += (Y[i] - p) * (Y[i] - p); c++; }
  return e / c;
}
scores(w0, S);
let K = 100, bestL = 1e9;
for (let k = 40; k <= 600; k += 10) { const l = loss(k, false); if (l < bestL) { bestL = l; K = k; } }
console.error('K = ' + K + ', start loss train ' + loss(K, false).toFixed(5) + ' test ' + loss(K, true).toFixed(5));
// Adam on the train set, L2 pull towards the start weights (rare squares stay sensible)
const w = Float64Array.from(w0), m = new Float64Array(P), v2 = new Float64Array(P), grad = new Float64Array(P);
const lr = +(process.env.LR || 2), lam = +(process.env.LAM || 2e-6), iters = +(process.env.ITERS || 300);
let ntrain = 0; for (let i = 0; i < n; i++) if (!isTest(i)) ntrain++;
for (let it = 1; it <= iters; it++) {
  scores(w, S);
  grad.fill(0);
  for (let i = 0; i < n; i++) {
    if (isTest(i)) continue;
    const p = 1 / (1 + Math.exp(-S[i] / K));
    const gsc = -2 * (Y[i] - p) * p * (1 - p) / K;
    const o = i * P;
    for (let j = 0; j < P; j++) if (F[o + j] !== 0) grad[j] += gsc * F[o + j];
  }
  for (let j = 0; j < P; j++) {
    const gj = grad[j] / ntrain + lam * (w[j] - w0[j]);
    m[j] = 0.9 * m[j] + 0.1 * gj; v2[j] = 0.999 * v2[j] + 0.001 * gj * gj;
    const mh = m[j] / (1 - Math.pow(0.9, it)), vh = v2[j] / (1 - Math.pow(0.999, it));
    w[j] -= lr * mh / (Math.sqrt(vh) + 1e-9);
  }
  if (it % 50 === 0) { scores(w, S); console.error('iter ' + it + ' train ' + loss(K, false).toFixed(5) + ' test ' + loss(K, true).toFixed(5)); }
}
scores(w, S);
console.error('end: train ' + loss(K, false).toFixed(5) + ' test ' + loss(K, true).toFixed(5));
fs.writeFileSync(out, JSON.stringify(Array.from(w, x => Math.round(x))));
console.error('wrote ' + out);
