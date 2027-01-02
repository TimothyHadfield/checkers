# Marcher as our top checkers computer: measure first

## NEXT STEP (2027-01-02)
**State:** the counted run (53282437305, commit `d9c52a8`) passed both matches, see "Result". **The light version is built in
as the Expert of American checkers on branch `expert-level`**, not merged, see "On the site".
Never push to `marcher-run/counted` again: that would start a second one.

Left: an audit, the merge, and a look on a real iPhone (speed there is not measured).

## On the site (branch `expert-level`, 2027-01-02)
- **Who plays:** level 5, American rules only (`isMarcher` in `js/levels.js`). Every other rule set keeps our own Expert.
  Hint, coach and review keep our own engine.
- **Files:** `js/marcher/` holds the built program (marcher.js + marcher.wasm, 111 KB, no tables), its license and
  SHA256SUMS. `expert-build.yml` built it on GitHub from the pinned commit; it is byte for byte the measured program.
  Notices: `NOTICE`. The offline list (`sw.js`) finds the files by itself, so Expert works without internet.
- **Time:** 0.7 s a move at most, whatever the device. In the browser test, 0.6 to 0.7 s on average, longest 1.22 s, and 1.60 s
  with the browser held to a quarter of a processor (measured, run 53286641648).
- **Our extra rules** (`js/expert.js`), because Marcher doesn't know the draw after 40 king moves each: near the limit
  (30 half-moves before it) a lead shrinks with the count, a man moves when that still wins, the count is kept when behind,
  and an immediate draw is taken when behind and refused when ahead.
- **Opening variety:** in the first 8 half-moves it picks among moves within 10 of the best, so games differ.
- **If it can't load:** a bar says "Expert could not load" with "Other level" and "Try again". No other level plays under the name.
  A download that takes over 30 s (111 KB) counts as failed. "Other level" is never a loss, in a challenge game either (`Profile.cancel`).
- **Same player:** move, score and searched count equal the measured player's on 101 of 101 positions in WebKit and Chrome.

Games of the player as shipped (`tests/expert-arena.mjs`, run 53286212446, both colours per opening):
| against | games | wins, draws, losses | score (95%) |
|---|---|---|---|
| our old Expert | 120 | 96, 19, 5 | 87.9% (83.8 to 92.0) |
| our old Expert, Marcher at a quarter of the time | 120 | 89, 30, 1 | 86.7% (82.6 to 90.8) |
| Hard | 48 | 43, 5, 0 | 94.8% |
| Medium | 48 | 47, 1, 0 | 99.0% |
| Beginner | 48 | 48, 0, 0 | 100% |

**Varied openings cost nothing that shows** (run 53287580616, 320 games each, a quarter of the time, against our old Expert):
85.2% (82.4 to 87.9) varied, 86.3% (83.5 to 89.0) always the best opening move.

**The 40-king-move limit matters little.** Of 1,600 games, 24 came near it. Each was played on twice from there, without
and with our extra rules: Expert led in 10 (6.5 points either way), was level in 5 (2.5 either way) and behind in 9 (1 point
without, 1.5 with). Three of the ten leads ended in exactly that draw, with and without our rules, so it does let a small
lead go that way now and then, in about 1 game in 500. Our rules did no harm and showed no clear gain.

## Result (counted run 53282437305, measured 2027-01-02, seed 4127, about 1.1 job-hours)
| Marcher against our Expert | games | wins, draws, losses | score (95%) | bar range | time a move | bar |
|---|---|---|---|---|---|---|
| full: tables, equal time | 240 | 211, 26, 3 | **93.3%** (91.0 to 95.6) | 90.7 to 96.0 | 382 ms, Expert 478 | PASS |
| light: no tables, a quarter of the time | 240 | 176, 62, 2 | **86.3%** (83.4 to 89.1) | 83.0 to 89.5 | 114 ms, Expert 514 | PASS |

American rules only. No step Marcher played was illegal (the run would have stopped). No game hit the length cap. Full and
light differ in two things at once, so this does not say how much the tables alone are worth.

**Limits:** at most 6 jobs at once, 8 job-hours in total with the rehearsal, 38 unfinished jobs over all our repos.

## Tim's words (2027-01-02)
"if there's already near-perfect AI's on certain platforms for some of these games, can't we just use them for our cite?"

## What Marcher is
- <https://github.com/Stermere/Checkers-Engine>, American checkers in C: search plus a small network. Pinned to commit
  `1fa785edbe8003445163a63f00f04a4c0b77254b` (2026-08-15), the commit of its own published browser build.
- Claimed by its author: about 50 Elo below KingsRow 1.19e at 0.5 s a move; no number of games given.
- We build its own browser version with its own script (emscripten 6.0.6). That version has no opening book.
- Endgame tables (exact results for few pieces) are a separate download, `db.tar.gz`, 4,407,671 bytes, pinned by checksum.

## Licence (files read 2027-01-02)
- `LICENSE` in the repo: MIT, "Copyright (c) 2023-2026 Collin Kees". The README says: use it in anything, keep the notice.
  The network is a source file in that repo (`nnue_weights.h`), so the same licence covers it.
- Endgame tables: published in the same repo's releases and made by its own `db_gen.c`; no separate licence text seen.
- The README says KingsRow was an opponent in training and that no KingsRow code is included.
- Using it means showing the MIT notice. The built file also holds a little emscripten code (MIT), same duty.

## Safety
Marcher is built and run only on GitHub Actions with a read-only token, never on the laptop, never in this repo. Only
text reports and game scores come back.

## Rules, ours against Marcher's (source read)
| | Our American game | Marcher |
|---|---|---|
| Board, first move | Black moves first, from the bottom | same; its player 1 moves up |
| Jumps | forced, any jump may be chosen, a multiple jump must be finished | same, but it answers one jump at a time |
| Kings | one square, any direction | same |
| Man reaching the far row by a jump | crowned, move ends | same |
| No move left | loses | same |
| Same position | draw at the third time | knows this rule, but is only shown the positions where it is to move |
| 40 moves each of kings only, no jump | draw | does not know this rule |

The games use our rules, draws included. The last row can only cost Marcher something, never help it.

## The bridge (`tests/marcher-bridge.mjs`) and the games (`tests/marcher-arena.mjs`)
- On every turn Marcher's number of first steps must equal ours and each step it plays must belong to one of our legal
  moves, else the run stops. `check` compares counts three steps deep on a few hundred positions, and plants mistakes.
- Our side: Expert exactly as on the site (`js/engine.js`, `js/levels.js`: 400,000 positions a move).
- **Equal time:** Marcher may use the average time Expert's own moves take in the same process on the same machine.
- Each opening (4 random legal moves) is played twice with the colours swapped. Ranges are counted over openings.
- Both start each game with empty memory. 300 half-moves without a result counts as a draw (reported).

Two matches against Expert:
- **full**: with endgame tables, equal time. Is Marcher stronger than our best?
- **light**: no tables, a quarter of Expert's time. Is the smallest, quickest version that a phone could use stronger?

## Bars (written before any game)
- **Small screen**, in the rehearsal: 20 openings (40 games) for each match, seed 900, never counted. **Stop rule:** if the
  95% range of **full** reaches down to 50% or lower, our Expert is holding even: stop and report. Otherwise play the
  counted run. If only light fails this, the counted run has full alone.
- **Counted run:** a match passes when the lower end of its range is above 50%. With two matches the range is wider than
  95% (z = 2.24), so both together hold at 95%; the plain 95% range is reported beside it. Played once, read once.
- **Sizes and seed (final, set before any counted game; `tests/marcher-run.json`):** seed 4127, 120 openings (240 games)
  for each match, as planned before the screen. Expected cost (reasoned): 5 jobs of about 15 to 20 minutes.

## Rehearsal (run 53280683567, measured 2027-01-02, one 12-minute job; not counted)
- **Bridge OK:** same move counts on 823 of 823 positions, a legal move on all 823. Four of the five planted mistakes were
  caught. The fifth (not telling Marcher which piece must jump on) was caught on 0 of only 4 positions, so `check` does
  not prove that part. In the games it is still guarded: a wrong step would stop the run.
- Expert against itself: exactly 50.0% (16 games).
- **Screen, 40 games each:** full 30 wins, 9 draws, 1 loss = 86.3% (95% 79.6 to 92.9); light 25 wins, 14 draws, 1 loss =
  80.0% (95% 71.6 to 88.4). **Stop rule: both are above 50%, so the counted run goes ahead with both.**
- Time a move: full 342 ms against Expert's 405; light 101 ms against 414.
- **Size:** engine 190 KB + 11 KB (111 KB gzipped). Tables 18.6 MB (4.4 MB gzipped); their win/loss/draw part 3.7 MB
  (0.7 MB gzipped). Chromium and WebKit gave the same answers as node on 40 of 40 positions. iPhone speed NOT measured.
