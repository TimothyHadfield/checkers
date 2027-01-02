# Marcher as our top checkers computer: measure first

## NEXT STEP (2027-01-02)
**State:** the rehearsal is playing: **run 53280683567**, commit `ee38cdd`, started 09:50 UTC, at most 2 hours. Its build,
bridge and browser steps have passed (numbers not read yet); the small uncounted screen is playing. No counted game played.

1. Read its `report` artifact only (`gh run download <id> -R TimothyHadfield/checkers -n report -D <new empty folder>`),
   never `eng`. Check: BRIDGE OK, planted mistakes caught, `self` exactly 50%, both browsers equal to node.
2. Apply the stop rule below. If it says go on: write sizes and seed here and in `tests/marcher-run.json`
   (`{"engine_run": id, "seed": .., "z": 2.24, "pairs": {"full": .., "light": ..}, "share": {"full": 1, "light": 0.25},
   "sha256": {"marcher.js": .., "marcher.wasm": ..}}`, seed not 900), commit, then
   `git push origin marcher:marcher-run/counted`, once.
3. Read once, write the result here, report. Nothing goes on the site or to main from this plan.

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
