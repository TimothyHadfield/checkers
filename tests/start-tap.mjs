// A tap on Start must count even when the lobby hears something between the press and the release.
// node tests/start-tap.mjs [--engine webkit|chromium] [--ref origin/main] [--runs 40] [--plain 200] [--out dir]
// --ref: the js and index.html of that commit instead of the files here (to see the test fail on the old code).
// No internet, no Firebase: js/online.js is replaced by a small fake room whose snapshots have the real kit's shape.
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs"; import http from "node:http"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const engine = arg("engine", "webkit"), ref = arg("ref", ""), runs = +arg("runs", 40), plain = +arg("plain", 200), out = arg("out", "");

// ---- this game
const START = '[data-on="start"]', PEOPLE = ".seats";
const ALONE_STARTS = 1;      // an open seat becomes a computer
const TABLE_TAP = "";        // a button of the online table that sends a move ("" = not checked)
const openRoom = async (p) => { await p.waitForFunction(() => window.CkApp && document.querySelector("[data-st-card]")); await p.evaluate(() => window.COACH && COACH.closeOffer()); await p.click('[data-st-card="american"]'); await p.click('[data-on="open"]'); await p.fill("#on-name", "Ann"); await p.click('[data-on="create"]'); await p.waitForSelector(".code-big"); };

const FAKE = `
export function createOnline({ game }) {
  const f = {}, emit = (e, x) => (f[e] || []).forEach((g) => g(x));
  let state = null, options = {}, v = 0;
  const seat = (name, isHost) => name ? { kind: "human", name, online: true, isHost, open: false, auto: false } : { kind: "empty", name: "", online: false, isHost: false, open: true, auto: false };
  const T = globalThis.__T = { starts: 0, acts: 0, friend: "",
    snap: () => ({ mode: "online", code: "42", status: state ? "playing" : "lobby", createdAt: 1, matchId: "42-1", seats: [seat("Ann", true), seat(T.friend, false)], mySeat: 0, isHost: true, hostAway: false, options: JSON.parse(JSON.stringify(options)),
      pub: state ? JSON.parse(JSON.stringify(game.publicView(state))) : null, mine: null, toAct: state ? game.toAct(state) : [], myTurn: !!state, autoPlay: false, seatRequests: [], v: v++, error: null, problem: null }),
    hear(friend) { if (friend != null) T.friend = friend; emit("change", T.snap()); },
    table() { state = game.setup(2, options, Math.random, [{ kind: "human", name: "Ann" }, { kind: "human", name: "Ben" }]); T.hear(); } };
  return { on(e, g) { (f[e] = f[e] || []).push(g); return () => {}; },
    async createRoom(o) { options = o.options || {}; T.hear(); return { ok: true, code: "42" }; },
    async start() { T.starts++; return { ok: true }; }, async act() { T.acts++; return { ok: true }; },
    async leave() { return { ok: true }; }, async resume() { return { ok: false }; }, noTakeover() {}, close() {} };
}
export const findPlayers = () => ({}), readInvite = () => null, shareInvite = async () => {};
`;
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".html": "text/html" };
const server = http.createServer((q, r) => {
  const f = decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html", full = path.join(ROOT, f);
  let body;
  try { body = f === "js/online.js" ? FAKE : ref && /^(index\.html|js\/)/.test(f) ? execFileSync("git", ["-C", ROOT, "show", ref + ":" + f], { maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }) : fs.readFileSync(full); }
  catch (e) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); r.end(body);
});
await new Promise((go) => server.listen(0, "127.0.0.1", go));
const url = `http://127.0.0.1:${server.address().port}/`;

const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };
const b = await pw[engine].launch();
try {
  const ctx = await b.newContext({ ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 }, serviceWorkers: "block" });
  await ctx.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(15000); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(url); await openRoom(p);
  const hear = (n) => p.evaluate((x) => window.__T.hear(x), n), got = (k) => p.evaluate((x) => window.__T[x], k), zero = () => p.evaluate(() => { window.__T.starts = window.__T.acts = 0; });
  const box = (s) => p.evaluate((x) => { const q = document.querySelector(x).getBoundingClientRect(); return { x: q.x, y: q.y, width: q.width, height: q.height }; }, s);   // in one step: a redraw can't come between
  const text = () => p.textContent(PEOPLE);
  // press, [something arrives], release: how many of n taps did nothing
  async function lost(n, sel, count, during) {
    let miss = 0;
    for (let i = 0; i < n; i++) {
      await zero(); const r = await box(sel);
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(30);
      await during(i); await p.waitForTimeout(30); await p.mouse.up(); await p.waitForTimeout(40);
      if (await got(count) !== 1) miss++;
    }
    return miss;
  }
  await hear("Ben");
  let m = await lost(runs, START, "starts", async () => {}); ok(m === 0, `nothing arrives: ${m} of ${runs} taps on Start lost`);
  m = await lost(runs, START, "starts", () => hear()); ok(m === 0, `the same lobby again while pressed: ${m} of ${runs} lost`);
  m = await lost(runs, START, "starts", (i) => hear("Ben" + i)); ok(m === 0, `a changed lobby while pressed: ${m} of ${runs} lost`);
  ok((await text()).includes("Ben" + (runs - 1)), "and the change is on the screen afterwards");

  // ordinary quick taps in a lobby that hears something every 50 ms
  const r = await box(START);
  await zero(); await p.evaluate(() => { window.__iv = setInterval(() => window.__T.hear(), 50); });
  for (let i = 0; i < plain; i++) { await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(7); }
  await p.evaluate(() => clearInterval(window.__iv)); await p.waitForTimeout(60);
  m = plain - await got("starts"); ok(m === 0, `quick taps, an update every 50 ms: ${m} of ${plain} lost`);

  // the screen never stays old: a release somewhere else, a finger that stays down
  await p.mouse.move(r.x + 50, r.y + 20); await p.mouse.down(); await hear("Zoe"); await p.mouse.move(5, 5); await p.mouse.up(); await p.waitForTimeout(600);
  ok((await text()).includes("Zoe"), "released somewhere else: the lobby is up to date");
  await p.mouse.move(r.x + 50, r.y + 20); await p.mouse.down(); await hear("Kim"); await p.waitForTimeout(3300);
  ok((await text()).includes("Kim"), "a finger that stays down: up to date after 3 s"); await p.mouse.up(); await p.waitForTimeout(500);
  if (!ALONE_STARTS) {
    await hear("Ben"); m = await lost(5, START, "starts", async () => { await hear(""); });
    ok(await got("starts") === 0 && await p.isDisabled(START), "the friend left while pressed: no start, and Start is off");
    await hear("Ben");
  }
  if (out) { fs.mkdirSync(out, { recursive: true }); await p.screenshot({ path: path.join(out, `lobby-${engine}.png`) }); }
  if (TABLE_TAP) {
    await p.evaluate(() => window.__T.table()); await p.waitForSelector(TABLE_TAP);
    m = await lost(runs, TABLE_TAP, "acts", () => hear()); ok(m === 0, `a table button, an update while pressed: ${m} of ${runs} lost`);
    if (out) await p.screenshot({ path: path.join(out, `table-${engine}.png`) });
  }
  ok(!errs.length, "no page errors " + errs.slice(0, 2).join(" | "));
} catch (e) { ok(false, String(e.message).split("\n").slice(0, 3).join(" ")); }
await b.close(); server.close();
console.log(`${engine}${ref ? " at " + ref : ""}: ` + (bad.length ? bad.length + " FAILED" : "all ok")); process.exitCode = bad.length ? 1 : 0;
