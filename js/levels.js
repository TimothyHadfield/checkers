/* Computer levels. Strength comes from a fixed amount of search (nodes), not from time, so a level
   plays the same on a phone and a laptop. The weak levels also add random noise to their choices.
   MEASURED is written by tools/measure-levels.js (head-to-head games, colours swapped). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CkLevels = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEVELS = [
    { id: 1, name: 'Beginner', note: 'Looks 2 moves ahead', opts: { depth: 2, multi: true, noise: 140 } },
    { id: 2, name: 'Easy', note: 'Looks 4 ahead', opts: { depth: 4, multi: true, noise: 45 } },
    { id: 3, name: 'Medium', note: 'Club player', opts: { nodes: 2500, multi: true, noise: 15 } },
    { id: 4, name: 'Hard', note: 'Strong', opts: { nodes: 100000 } },
    // Expert since 2026-12-01: the strong search with the tuned evaluation (engine.js, opts.strong); 400,000
    // nodes there take about the same time as the old 450,000 (measured), see docs/ai-strength.md.
    // Only for the rule sets where it measured stronger (STRONG_RULES); elsewhere Expert plays as before (oldOpts).
    { id: 5, name: 'Expert', note: 'Full strength', opts: { nodes: 400000, strong: true }, oldOpts: { nodes: 450000 } },
  ];
  const STRONG_RULES = ['american', 'casual'];
  // Since 2027-01-02 the Expert of American checkers is Marcher (js/expert.js); the opts above still are the Expert of
  // every other rule set, and the one Marcher was measured against.
  const isMarcher = (id, st) => id === 5 && !!st && st.variant === 'american';
  const byId = id => LEVELS.find(l => l.id === id) || LEVELS[2];
  // The search options for one move. The strong levels would always play the same game from the same
  // position, so in the opening (their first moves, ply < VARY_PLIES) they pick at random among the moves
  // that score within VARY centi-men of the best (multi search + a little noise). Beginner/Easy/Medium already
  // vary (Medium's small noise all game, added 2026-10-27, puts it clearly between Easy and Hard).
  const VARY_PLIES = 8, VARY = 10;
  function optsFor(id, st, seed) {
    const lv = byId(id);
    const base = lv.oldOpts && st && !STRONG_RULES.includes(st.variant) ? lv.oldOpts : lv.opts;
    const o = Object.assign({ seed: seed == null ? (Date.now() & 0xffffff) : seed }, base);
    if (!o.noise && st && st.ply < VARY_PLIES) { o.multi = true; o.noise = VARY; }
    return o;
  }
  // copied from tools/measured-american.json (Medium = 2500 nodes + noise 15, Hard/Expert vary their first
  // 8 plies; run 2026-10-27, 48 games per pair). score = the LOWER level's score.
  // 4v5, 3v5 and 1v5: the Expert of American checkers as the page seats it (Marcher), 2027-01-02, 48 games each on
  // GitHub (expert-games.yml). The Expert before it scored 34-12-2, 35-11-2 and 48-0-0 in the same three.
  const MEASURED = {"variant":"american","gamesPerPair":48,"date":"2027-01-02","pairs":{"1v2":{"score":0.104,"w":1,"d":8,"l":39},"2v3":{"score":0.281,"w":4,"d":19,"l":25},"3v4":{"score":0.24,"w":5,"d":13,"l":30},"4v5":{"score":0.052,"w":0,"d":5,"l":43},"3v5":{"score":0.01,"w":0,"d":1,"l":47},"1v5":{"score":0,"w":0,"d":0,"l":48}}};
  return { LEVELS, byId, optsFor, isMarcher, MEASURED, VARY_PLIES, STRONG_RULES };
});
