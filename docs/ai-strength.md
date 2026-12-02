# Computer strength — what perfect means, how the Expert was made stronger, and what's next

Pass of 2026-12-01 (manager brief: "make the computers a lot better ... eventually basically perfect").

## 1. What "perfect" means for checkers
- **American checkers (8×8) is solved: perfect play from the start is a draw** (Schaeffer et al., *Checkers Is Solved*,
  Science 2007). The proof used an endgame database of every position with 10 or fewer pieces
  (3.9 × 10^13 positions, ~237 GB compressed) plus a proof tree over the openings.
- So a "perfect" computer is one that never loses a drawn position and always converts a won one. Chinook /
  KingsRow get there with huge endgame databases (KingsRow: 10 pieces, ~100 GB) and big opening books.
- **Not reachable in a phone browser as is**: the databases alone are thousands of times the 1 MB download limit.
  What is reachable: a strong alpha-beta searcher with a learned evaluation (what KingsRow and Scan do) and
  small, generated-on-the-phone endgame tables for the very last pieces.
- International (10×10), Russian, Brazilian, Pool, Italian, Spanish are not solved. The strongest program for
  10×10 is Scan (Fabien Letouzey): alpha-beta plus an evaluation made of many small board patterns trained by
  self-play. KingsRow took the pattern idea from Scan.

## 2. Method chosen, and why
(see section 4 for the numbers)
- Keep the engine's own move generator and draw-rule handling (checked by perft), add a **second search used only
  by the Expert level** (`opts.strong`), so the other levels, the coach and the puzzles play exactly as before.
- Search: principal-variation alpha-beta with iterative deepening, a two-slot transposition table, cheap leaf test
  ("any capture?") instead of a full move list, late-move reductions, forced replies free.
- Evaluation: a **learned evaluation** (Texel's method, the cheap cousin of KingsRow/Scan's trained evaluations):
  man and king values for every square, separate for full and empty boards, plus protected men, pieces left
  en prise, mobility, unstoppable men, trapped kings and "a lead counts more on an emptier board".
  Weights fitted to the results of thousands of fast self-play games (`tools/texel-games.js`, `tools/texel-tune.js`).
- Budgets are node counts, not time, so the level plays the same on every device (project rule).

## 3. Sources
- Schaeffer et al., Checkers Is Solved, Science 2007: https://www.cse.sc.edu/~mgv/csce580sp17/gradPres/schaeffer_CheckersIsSolved_Science2007.pdf
- IEEE Spectrum on the solution and database size: https://spectrum.ieee.org/checkers-solved
- Chinook: https://en.wikipedia.org/wiki/Chinook_(computer_program)
- KingsRow (Ed Gilbert; 10-piece database, opening books, learned evaluation): https://en.wikipedia.org/wiki/KingsRow
- Scan (Letouzey) source and pattern evaluation: https://github.com/RoepStoep/scan , https://www.chessprogramming.org/Fabien_Letouzey
- Pattern evaluation discussion (KingsRow took it from Scan): https://talkchess.com/viewtopic.php?p=887880
- Texel tuning method: https://www.chessprogramming.org/Texel%27s_Tuning_Method

## 4. Measured results (2026-12-01, laptop at 100% CPU from other jobs, so budgets are node counts)
Arena: `node tests/arena.mjs --a new --b base --games 20 --seed 11 [--scale 0.25] [--variant american] [--out f.jsonl]`
(`base` = `tests/baseline-ai.js`, the Expert as it was before this pass, frozen; random 4-ply openings, each played
twice with colours swapped; draw = ½; interval over opening pairs). Add up runs: `node tests/arena.mjs --sum a.jsonl b.jsonl`.

| Match (American) | Games | New W-D-L | New scores | 95% interval |
|---|---|---|---|---|
| old vs old (fairness check, budgets ×0.1) | 30 | 8-18-4 | 56.7% | 43.6–69.7% (even, as it should be) |
| **new Expert vs old Expert, full budgets** (seeds 11, 12, 13) | 38 | 22-12-4 | **73.7%** | 63.4–83.9% |
| new vs old, budgets ×0.25 | 62 | 40-16-6 | 77.4% | 70.5–84.4% |
| new vs old, budgets ×0.1 (tuned weights of an earlier fit) | 60 | 29-24-7 | 68.3% | 60.2–76.4% |
| strong search with the old evaluation vs old, ×0.1 | 30 | 11-14-5 | 60.0% | 48.5–71.5% |

Ladder: new Expert vs Hard, 48 games (`node tools/measure-levels.js 48 american 1 4v5`): 34-12-2 = **83%** (old Expert: 56%).

So most of the gain comes from the tuned evaluation; the search changes add a little and save ~10% time per node.

Move time: CPU time per decision on 8 middlegame positions (fastest of 2 runs): old Expert 450,000 nodes 1,564 ms,
new Expert 450,000 nodes 1,719 ms, so the new Expert gets 400,000 nodes. Re-measured (fastest of 3): old 1,484 ms,
new 1,504 ms: the same time as before. Both are slower than the brief's "about 300 ms here" target on this
saturated laptop (the old Expert already was); it runs in the Web Worker with the thinking indicator.
In the arena at full budget (wall clock, busy laptop): new 2.1 s a move, old 1.9 s.

Other rule sets (new Expert vs old, budgets ×0.1, 8 games each, a regression check rather than a measurement):
Casual 100% (8-0-0), Italian 50% (1-6-1), Kings fly 50% (1-6-1), Brazilian 44% (2-3-3), Russian 31% (2-1-5),
Pool 31% (1-3-4); International and Spanish not run. No proven gain outside American/Casual, so the Expert
uses the strong search only there (`STRONG_RULES` in levels.js); everywhere else it plays exactly as before. Casual: the old search was broken (every quiet line came back as a forced win), so the new
Expert wins every game there; the fix also changes Casual for the lower levels (they now look ahead).

Tuning data: 121,161 positions from 1,172 fast self-play games (1,200 nodes a move, random openings,
noise in the first 16 plies). Held-out games: squared error 0.06687 → 0.06570 (K = 120).

## 5. Next step toward perfect
1. **Tune the other rule sets** the same way (`tools/texel-games.js <variant>`, then `tools/texel-tune.js`, paste the
   weights into `TUNED` and `TUNED_FOR` in engine.js). Only American (and Casual) use tuned weights now; the
   others use the strong search with the hand-written evaluation.
2. **Richer evaluation**: Scan/KingsRow-style patterns (score small board regions, e.g. 4×4 or 8-square groups, by a
   table indexed by their contents), trained the same way on more and stronger games (deeper labels).
3. **Small endgame database generated on the phone**: all American positions with ≤4 pieces (~10^7 positions, a
   few seconds of retrograde analysis in the worker, kept in memory or IndexedDB) makes every such ending exact.
   The 10-piece database that proves the draw is ~100+ GB, far past a phone (the big databases are parked in
   docs/ideas.md #14; this is the small, made-on-the-phone kind).
4. Find out why the strong search did not help the flying-king rule sets with backward-capturing men (Russian,
   Pool, Brazilian; small samples) before tuning them: likely the late-move reductions miss their long tactics.
