# Checkers Lab — progress

## START HERE
Read this file, then `CLAUDE.md`, then `docs/rules-check.md`. Last updated: 2026-12-01 (stronger Expert; computer strength notes in `docs/ai-strength.md`).
Live: https://timothyhadfield.github.io/checkers/ · Repo: https://github.com/TimothyHadfield/checkers
2027-01-02 (build 37): while the Expert can't load, leaving the game is never a loss, also from the menu or after a reload (`exLost()` in app.js; before, both challenge and normal games counted as lost). Reasoned, not tested: after a site update the Expert may need one more visit with internet before it works offline again.
2027-01-02 (build 36): **Expert in American checkers is played by Marcher**, an open-source program (MIT, 111 KB, in a worker, works offline). Same name and place; saved games and old results untouched; other rule sets keep our own Expert. How, numbers and limits: `docs/marcher-plan.md`, "On the site". All tests: push to `expert-check`. Games: push to `expert-games`.
2027-01-02 (same branch, own commit), frozen board: in Safari's engine on a slow machine every repaint of the board took 1.2 s, because the wood grain is an SVG filter worked out again for each square. app.js now draws it once and uses the picture (if that fails, the SVG stays). This is why the challenge check's "quit = one abort, one loss" failed on GitHub and not on the laptop: the loss was recorded, only later than the kit's check waits (500 ms).
2027-01-01 (build 34), lost taps: a tap on Start did nothing when news from the room redrew the lobby between press and release (the button that was pressed was gone, so the browser made no click). The lobby's redraw now waits until the finger is off Start (`lobbyDraw` / `press` in app.js; 3 s at most). Only Start: a held press on Computer / Remove could otherwise hit a friend who has just sat down. Check: `node tests/start-tap.mjs --engine webkit|chromium` (no internet; `--ref <commit>` runs it on older code).
2026-12-31 (build 32, kit pilot): profile 2.5.2, online.js ff38d24e, fx 1.0.4. A reload with no internet keeps the online table for the next try (`kitRoom()`); Back while joining cancels the join (`net.joining`); a table just left never comes back on the screen (`net.leaving`, read in `onNet`). Leaving with internet gives the seat up; the same seat comes back only if the goodbye was never read. Checks: `Code Projects/manager-data/briefs/kit-browser-check.mjs` (how to run: `kit-rollout-2026-12-31.md` beside it).
2026-12-30 (branch `start-screen`, build 31): **the site opens on a picture card per rule set** (Tim: match "our new catan menu"). `js/start.js` + `css/start.css` are the same files in Ticket to Ride and Evolution: change them in all three. The pictures (`CkStartArt` in `js/start-art.js`) are this game's; the words are the ones the setup already had. A card opens the setup with those rules, "More rules" opens its old sheet, "Continue" is the game you left. `ui.cards` = the cards are showing: the computer waits. URLs: nothing = the cards, `#play` = straight in (a reload in the middle of a game keeps it); invites, shared games and an online room go straight in. Something new over a saved game (a card, online, Daily) asks first, because it counts as a loss (`freshStart`). Check: `node tests/start-ui.mjs [shotDir]`.

## Goal right now
First version done: play every common rule set against measured computers, friends on one phone, or online;
learn from a coach, review, puzzles and a position editor. Waiting for Tim's look at it on his phone.

## Status
| Area | State |
|---|---|
| Quit question 2026-12-30 (build 17) | A challenge game could not be quit: Game > New game flashed its question and it vanished, because the menu's own `history.back()` was read as the phone's Back by kit 2.4.2. Fixed in the kit (2.4.3). Test: `node tests/quit-ui.mjs [shots]` (WebKit 393, Chrome 1440; failed on 2.4.2). |
| New-user fixes 2026-12-30 (build 16) | online.js a77165e1: when the winner leaves after the end, the other player still reads their name, not "(computer)". Back on the leave box: fixed in kit 2.4.2. |
| Friend ratings (phase 4 of `_profile/docs/friends-elo-plan.md`), 2026-12-30 | Slice 1: kit 2.1.1, a first profile write sent twice by Safari no longer stops the backup. Slice 2: online games are keyed by the room's match id (code + creation time), so a second game on the same room code is no longer lost; an Invite button in the lobby shares `?join=42&t=…` (`acceptInvite`, app.js). Slice 5 (build 15): two signed-in friends get a head-to-head record and a friend rating, kit 2.4.0 `Profile.match` (`friendMatch` / `matchChanged` / `matchLine` in app.js). Only American checkers moves the rating. While such a game is on the coach is off, no computer takes an away seat, and leaving asks first and is a loss. Tests: `_online/test/match.browsers.mjs`. |
| Game log + challenge games (2026-12-14, app v17) | Shared kit game-profile 2.0. `PK.LOG` + `PK.details` (profile-ck.js) give each record: pieces taken / lost, most kings, longest jump, how it ended. Challenge switch on the setup and online forms; undo, Hint and coach are off in one; quitting = loss. `logStart()` / `coachIs()` in app.js. Test: `node tests/challenge-ui.mjs <url> [shots]`. Online challenge games not tried on real Firebase. |
| Rules: American, International 10×10, Russian, Brazilian, Casual (jumps optional) | Done. Perft matches published counts (American to depth 10, International to depth 9). |
| Draw rules (repetition, king-move limits, FMJD 16/5-move, CBJD, Russian 2.1.9.1) | Done, applied automatically |
| Engine (Web Worker, PVS alpha-beta, iterative deepening, TT, quiescence, endgame knowledge) | Done; ~12 plies in 3 s on a laptop (American) |
| 5 levels, measured head to head | Done (table below) |
| Coach: score bar, number, grades, points lost, hint, best line | Done |
| Review: accuracy %, graph, played vs best arrows, analyze whole game | Done |
| Analyze: set up a real-board position, best move + score, play from here | Done |
| Puzzles: 158 from self-play, all five rule sets | Done |
| Online rooms via `../_online/online.js` (copied unchanged) | Done; any mix of you / computer / friend |
| Tests: 48 node tests (`node --test "tests/*.test.*"`) | Done |
| Home-screen app + offline vs computer (shared `_pwa` kit 1.2.0, byte-identical) | Done; `tools/pwa-check.mjs` 18/18 |
| Wave 3 (2026-10-28): Pool, Italian, Spanish + American "Kings fly" house rule behind a "More rules" tile; Italian/Spanish boards mirrored; 103 puzzles for them; Videos section (5 YouTube links) in the rules sheet; My stats / Daily kept on short phones (moved into the Rules row) | Done; 65/65 node tests (17 new, 13 failed on the old build), pwa-check 18/18 |
| Fit pass 2026-11-27 (Tim: "make sure the user can actually see the full screen and everything") | Done. Measured crowded American + International midgames at 393×659, 320×568, 659×393, 1280×800, 1440×900: only phone sideways was short (board 297 px, 10×10 squares 29.7). Now 315 px (31.5 / 39.4 px squares). `tests/fit-ui.mjs` (`node tests/fit-ui.mjs http://127.0.0.1:PORT/`) 135/135; failed 1 on the old build |
| **Stronger Expert (2026-12-01)**, American + Casual | Done. New Expert vs the frozen old Expert (`tests/baseline-ai.js`), full budgets: **73.7%** over 38 games (22-12-4, 95% interval 63.4–83.9%); at budgets ×0.25: 77.4% over 62 games (70.5–84.4%); old-vs-old fairness check 56.7% (43.6–69.7%, even). Same CPU time per move as before (400,000 nodes of the strong search ≈ old 450,000, ~1.5 s CPU on this busy laptop). Method: second search (`opts.strong`) + evaluation tuned on 121k self-play positions (Texel). Other rule sets keep the old Expert exactly (no proven gain there, see Traps). Casual search bug fixed for all levels (every move used to score as a forced win) and the 40 Casual puzzles regenerated. |
| Improvement pass (2026-10-27): My stats (`_profile` 1.1.0: local Elo, awards, streak, Daily), `_coach` (guided first game, full rules sheet for all 5 rule sets), Daily game, 3-move ballot switch, share a finished game as a link | Done; WebKit flow script 25/25 (scratchpad `improve/checkers/flows.mjs`) |

### Measured strength (American, 48 games per match, random 4-move openings, colours swapped, draw = ½; 2026-10-27)
| Match | W-D-L (higher level first) | Score |
|---|---|---|
| Easy vs Beginner | 39-8-1 | 90% |
| Medium vs Easy | 25-19-4 | 72% |
| Hard vs Medium | 30-13-5 | 76% (was 56%) |
| Expert vs Hard | 34-12-2 | **83%** (new Expert, 2026-12-02; was 16-22-10 = 56%) |
| Expert vs Medium | 35-11-2 | 84% |
| Expert vs Beginner | 48-0-0 | 100% |
Budgets: Beginner depth 2 + noise 140, Easy depth 4 + noise 45, Medium 2,500 nodes + noise 15 (all game), Hard 100,000, Expert 450,000. Hard/Expert pick at random among moves within 0.10 men of the best for their first 8 plies (`optsFor` in levels.js), so no two games open the same. Level Elo shown in the app (Beginner anchored at 800): 800 / 1175 / 1325 / 1550 / 1825 (Expert was 1575 before 2026-12-02). Since 2026-12-01 Expert = 400,000 nodes of the strong search (American/Casual); the Expert vs Medium / Beginner rows are still the old Expert's (lower bounds).
Checkers is very drawish at the top (it is solved as a draw), so strong levels draw each other a lot.
New rule sets (2026-10-28, 24 games, Hard vs Medium only, `tools/measured-italian.json` / `measured-pool.json`): Italian Hard 17-5-2 = **81%** (±16 at 95%), Pool Hard 16-3-5 = **73%** (±18). Other pairs and Spanish/Kings fly not measured.

## End view (2026-12-09) — live
Tim: "Once a game finishes, the user wants to be able to see how everything went ... or just have a picture of the board". End card has "See the board": hides the card (board undimmed, every square tappable-clear) and shows a warm bar "Game over · <result> · Show result" (offerbar look) above the buttons (laptop: bottom of the side panel). `ui.endView` = gameKey, so a new game starts normal. History: the existing Review button (move list with grades) stays on the card; on laptop the move list stays in the side panel. Test: `node tests/endview-ui.mjs <url>` (serve first; WebKit 393x659 + Chromium 1280x800) failed on the old live build, passes now. NOT verified: online game end, sideways phone. Labels "See the board"/"Show result" are plain picks for Tim.

## Standing instructions (Tim's words)
- "add risk, clue, battleship, connect four, stratego, clue, checkers, pandemic, splendor, king of tokyo, 7 wonders, and evolution to the list of games."
- "add opptional sounds you can add to the games that reflect what's happening in the game accurately as well as win celebrations, and other fun annimations to go along with everything. Just make sure everything is customizable in the settings so the user can play as preffered." (2026-10-20)
- "make sure that each of the games also have a look to them so that the game (either board or card layout) looks almost identical to how the board or card layout looks like in real life ... It should look kind of like you're looking through a camera that is connected to a user's glasses that is playing in real life (not actually, but the layout and style of everything should be similar)." (2026-10-20)
- "Could you focus on making each game perfect especially in scenarios that the game doesn't expect or are a little weird." (2026-10-20)
- "for a lot of the games the cards or board layout is too small to easily see what's going on. ... Fix this so the view of what's happening and where everything is is very clear. Consider parts of the board that are dense in what's happening and if the user can reasonably see it." (2026-10-21)
- From the briefs: odds/numbers where the decision is made; computer players at measured strength; a study mode (points lost, hint, best move afterwards); a real-table companion; dark phone-first look with the Hub tokens; $0; no copyrighted art or rulebook text.

## Traps
- **Kit copies:** a kit's folder on this laptop can have Windows line endings, so `Copy-Item` gives other bytes than GitHub's. Copy with `node "Code Projects/manager-data/briefs/kit-copy.mjs" <this folder>`.
- **online.js cache stamp:** every import of `js/online.js` uses the `_online` content stamp (`?v=ff38d24e` since 2026-12-31). After a re-copy: put the new stamp from `node ../_online/tools/stamp.mjs` there, bump the importing file's `?v=` (and pwa.js `data-version`), then `node ../_online/tools/stamp.mjs --check .` must say OK.
- `js/online.js` is a copy of `../_online/online.js`: never edit here.
- The engine has its own move generator; any rules change must go into both `rules.js` and `engine.js`, then run the perft tests.
- Level strength depends on the engine: re-measure after any engine change (see CLAUDE.md).
- Port 8731 on this laptop is often taken by another project's server; serve on a random high port.
- Headless WebKit clicks can time out when the CPU is busy (other agents); rerun rather than "fix" the page.
- Pieces have `pointer-events: none`; tests click `.sq[data-s=N]` (square index), not the piece.
- History: sheets and the online screen push a `{layer}` entry so phone Back closes them first; closing them by button drops that entry with `popQuiet()`. Changing tab from a layer uses replaceState. Keep this when adding new overlays.
- **Home-screen app / offline (2026-10-27):** `sw.js`, `js/pwa.js`, `tools/pwa-check.mjs`, `tools/make-icons.mjs` are verbatim copies of `Board and Card Games/_pwa` (repo game-pwa); never edit here. `pwa.js` is a plain (not defer) script right before app.js, so `window.PWA` exists when app.js runs; bump its `data-version` with app.js's `?v=`. `PWA.safeToReload` (end of app.js): true only with no online room, no sheet/confirm layer, nothing thinking/animating/dragging, no focused field, and Settings open or Play with no game in progress. `window.CkApp = {cur, onSquare, ui}` exists for `tests/pwa-check.json`. Test: `node tools/pwa-check.mjs` (~1 min; `--engine chromium`).

- **Improvement pass files (2026-10-27):** `js/profile.js`+`css/profile.css` (`_profile` 1.1.0) and `js/coach.js`+`css/coach.css` (`_coach`) are verbatim kit copies (`-text` in `.gitattributes`; copy the kit folder's file as is, CRLF like most games, and compare blob hashes with Bank's copies). Re-copied 2026-10-27 (kitsweep): `_coach` 1.1.0, `_pwa` 1.3.0, pwa build 12, pwa-check 18/18 WebKit. Game glue: `js/profile-ck.js` (ratings from MEASURED, awards, Daily setup, what counts), `js/coach-ck.js` (rules sheet + guided steps), `js/share.js` (link format `variant~start~turn~move indexes base36~result`), `js/openings.js` (264 ballot lines made by `tools/make-openings.js`, ~25 min; drops any start worse than ±0.55 men). The `_coach` rules tabs wrap in the kit itself since 1.1.0 (the game-side override was removed).
- **What counts in My stats:** Hint or Undo used → "with help", not rated; guided games never count; no Undo in the Daily; quitting/New game vs the computer after your first own move (ballot moves don't count) = a loss; Analyze "play from here" games are "with help"; two-player games count with no winner; `g.counted` stops double counting.
- Medium's strength now comes from noise 15 as well as its node budget; re-measure (`node tools/measure-levels.js 48 american 4`, ~45 min) after any engine or level change, then paste the JSON into `MEASURED` (a test checks every step ≥65%).

- **Wave 3 (2026-10-28):** `R.MAIN_IDS` = the 5 tiles; `R.MORE_IDS` = pool, italian, spanish, flykings (behind the "More rules" tile / sheet); `R.VARIANT_IDS` = all 9 (Analyze list, rules table, tests). New variant flags: `noManTakesKing`, `prio` ('italian' | 'kings'), `mirror` (display + `sqName` only). Any tie-break change goes into both `prioFilter`s (rules.js and engine.js). YouTube links live in `js/coach-ck.js` (`vid()`); re-check them with `https://www.youtube.com/oembed?url=...&format=json`.
- Port 47613 was taken by another project's server on 10-28 (Windows lets two servers bind it): pick another and pass `--directory`.
- **Kit sweep 2026-10-28:** `_coach` 1.2.0 + `_pwa` 1.4.0 re-copied (pwa build 14); first-visit offer uses `place:'auto', avoid:['[data-start]']` (old `--coach-offer-bottom` override removed); offer clear of tab bar + Start at 393×659/320×568/659×393, Settings no sideways scroll at 320, pwa-check 18/18.

- **Computer strength (2026-12-01):** arena `node tests/arena.mjs --a new --b base --games 20 --seed 11 [--scale 0.25] [--variant v] [--out f.jsonl]`, sum runs with `node tests/arena.mjs --sum a.jsonl b.jsonl`. A full-budget game takes ~4 min per thread on the busy laptop; keep ≤2 arena processes. `tests/baseline-ai.js` is frozen: never edit it. The Expert's strong search lives in engine.js `search2` (only with `opts.strong`; other levels, coach, hints and puzzles use `search` unchanged). Tuned weights: `TUNED` / `TUNED_FOR` in engine.js (American + Casual). `levels.js` `STRONG_RULES` = where Expert uses it; other rule sets use `oldOpts` (450,000 nodes, old search) because 8-game checks at ×0.1 showed no gain (Italian 50%, Kings fly 50%, Brazilian 44%, Russian 31%, Pool 31%). To extend: `node tools/texel-games.js <variant> 300 <seed> 1200 out.jsonl` (2 runs), `node tools/texel-tune.js <variant> w.json out*.jsonl`, add to TUNED/TUNED_FOR and STRONG_RULES, then measure in the arena. Next steps toward perfect: `docs/ai-strength.md` §5.

## Decisions
- 2026-12-01: the new Expert brain went into the existing "Expert" level (generic name); no new level. Casual's lower levels now look ahead too (bug fix), so they are stronger in Casual than before; not re-measured.
- New rule sets sit behind one "More rules" tile so the Play screen keeps its height; "Kings fly" is listed there as a house rule (not a Settings switch) so the computer, Review, share links and online all see it as its own rule set.
- Draw rules are applied automatically (no referee to claim them).
- Russian king-only limit 15 moves (official text), not lidraughts' 16; Brazilian follows the CBJD rulebook.
- Medium budget lowered from 12,000 to 2,500 nodes so it sits between Easy and Hard.
- Coach grades: lost ≤0.1 men Best, ≤0.3 Good, ≤0.7 Inaccuracy, ≤1.5 Mistake, else Blunder; forced moves don't count. Accuracy = mean of max(0, 100 − 40 × lost).
- Online computer seats think on the host's browser, capped at Hard.
- The laptop side panel shows the best line from your last move (not the current one, which would give away the answer).
- Undo is off after a resignation or an agreed draw (other finished games can still be taken back vs the computer).
- 2026-11-25 (Catan-lessons pass, app.js v14): a win seen live stays on the normal board for 5 s (2.5 s on Fast) with the last move marked and the winner's player row glowing gold (`.pl.won`, app.js `maybeFinale`/`finaleOn`), then the end card. Not for resignations or draws. Already fine: no page scroll at 393×659 / 1280×720, colour choice is the player's (First/Second/Random), both rows show the same counts.

- 2026-11-27 fit pass (app.js v15, pwa data-version 16): phone sideways only (media query = `isLand()`), the tab bar is 46 px (`--tabbar`) and `.view` padding 6/6; `landBoard` reads the view's real padding. Upright phone and laptop already used 97–99% of the space, left alone. 10×10 squares on iPhone SE stay 27 px (320 px wide / 10 is the physical limit).
- 2026-12-01: setup panel edge sat 7 px under the tab bar at 393×659 and 18 px at 375×553 (measured); tighter gaps on phones, data-version 17.

## Fresh-agent QA (2026-10-20, live site) — fixed
Back left the site from the online screen/sheets; setup hid Start under the tab bar on 375×553 and 320 wide; pasted room code with a space failed; Undo revived a resigned game. All fixed and re-measured (scratchpad fixes.mjs).

## Design pass (2026-10-20) — done
Turn shown as a warm pill on the player row; setup fits 393×659 and iPhone SE with no inner scroll (was cut under the tab bar); Review phone board larger; desktop setup centred; bigger game-over card with a pop-in; clearer must-jump glow; bigger ‹ › glyphs; 40px+ hit area on the ? buttons; larger side-panel text on laptop.
Also fixed: Review said "No game yet" during a just-started game (now shows it, online too); puzzle attempts are stored (`pz.tried`), so a reload never says "First try!" after a wrong try.
Verified with a WebKit script (scratchpad `design/checkers/shots.mjs`, before/after screenshots at 393×659, 1280×800, SE): both bugs reproduced before, gone after; no overflow, no console errors.

## Sound, celebrations, animations (2026-10-20) — done
`js/fx.js` = shared `_fx/fx.js` 1.0.4, copied unchanged (recopy when it changes; bump `?v=`). `js/sfx.js` = this game's event map + effects (node-tested in `tests/fx.test.js`). Settings tab → "Sound & effects" panel (`FX.renderSettings`, restyled in index.html `#fx-box` to the game's blue switches).
| Event | Sound | Effect |
|---|---|---|
| Plain move (yours, computer, opponent, puzzle, analyze) | `slide` then `place` (wood) as it lands | existing slide |
| Each jump of a capture | `capture`, pitch rises 7% per hop | taken piece lifts off |
| Man crowned | `ding` after landing | crown drops in + piece pops |
| Any capture | — | "+N" floats by the capturer's count |
| Your multi-jump of 3+ | — | `celebrate big` |
| Tap a piece that can't move / must-jump refused / bad drop | `error` | piece shakes |
| Select a piece | `tap` | — |
| Online: it becomes your turn | `turn` | your name pulses |
| Game over | `celebrate win` (winner's colours) / `lose` / custom `draw` (two calm notes + end card pop) | |
| Puzzle solved / wrong | `celebrate big` / `error` + board shake | |
Computer/opponent moves use the same sounds at 0.85 volume. Animations off = `html.fx-still` (all CSS transitions/keyframes off, moves instant, sounds keep pace); Fast = `html.fx-fast`.

## Real-table look (2026-10-20) — done
Game in progress sits on a wooden table (`css/table.css` + `js/table.js` = shared `_table` (recopied 1.0.1 in the edge pass; Checkers has no flip cards), copied unchanged; `.gitattributes` keeps them and `js/fx.js` LF — recopy byte for byte). Board: walnut frame + inlay, grained squares (index.html `.board-wrap`). Pieces: `pieceSVG` in app.js (shadow, side wall, fluted rim; king = two stacked discs + stamped crown). Captured checkers: `pileHTML` stacks of 4 in front of the capturer; a taken piece flies there (`FX.flyTo`). Helpers smoked glass; laptop move list = paper scoresheet; phone landscape = `#game.land` grid. Setup/online lobby keep the plain look. Research + shots: scratchpad `table/checkers/` (real.md, before/, after3/).
- Trap: pieces now carry `data-side`; the `.pile` element is the flight target.

## Edge-case pass (2026-10-20) — done
50 weird scenarios (scratchpad `edge/checkers/scenarios.md`), checked in WebKit by `edge/checkers/edge.mjs` (57 checks) + the node tests. 9 failed, all fixed:
| Scenario | Was | Now |
|---|---|---|
| Two players, draw offer open, board tapped | uncaught error | "Accept or decline the draw first"; nobody moves while an offer is open (online too) |
| "Medium computer" at 320 px, phone sideways, 200% zoom | name cut | name never cut: the count line shortens, then the captured stacks slide together (last stack stays whole) |
| Same game in two tabs | stale tab could overwrite moves | `storage` event reloads the game; only the visible tab plays the computer |
| Back with a Resign/Quit/Leave box open | left the site | the box has its own history entry; Back closes it |
| Analyze: two capture routes to one square | could not pick the second route | tap the first landing square, as on Play |
| Analyze: second move tapped during a slide | replaced the first move | taps wait for the slide |
| Review "Analyze" when the engine fails | stuck on "Analyzing… 0%" forever | carries on (main-thread fallback) |
| Computer fails to answer a draw offer | game stuck | offer lapses ("declines") |
| Puzzle solved by the other capture route | replay could stop | solution's own route is used |
Passed as-is: every ending's end card, first-move win, empty Analyze position, long 160-ply game, rapid taps/Undo/Start/Hint, resign while thinking, reload mid-think/mid-slide, storage blocked, corrupt saves, offline online-room create, rotate mid-slide, 320–1920 px, light preference.
- Trap: headless WebKit on a busy laptop drops frames, so Playwright clicks time out; the harness clicks with `force` / DOM clicks and waits longer. Rerun before "fixing".

## Visibility pass (2026-10-21) — done
Tim: "for a lot of the games the cards or board layout is too small to easily see what's going on ... Fix this so the view of what's happening and where everything is is very clear." Audit + shots: scratchpad `vis/checkers/` (audit.md, before/, after/, check.mjs, layout-test.mjs).
| Screen | Was | Now |
|---|---|---|
| Review, iPhone 393×659 | board 197 px (cells 25) | 312 px (cells 39): graph sits between « ‹ and › », one move row shows |
| Review, iPhone SE | 182 px | 221 px |
| Review / Analyze / Puzzles, phone sideways | 182 px, controls under the tab bar, page scrolled | 297 px board left at full height, controls beside it (`.split.land`, `isLand()`/`landBoard()` in app.js) |
| King crown | 56% scale (~8 px on a 10×10 phone board) | 78% scale |
Play tab was already fine (phone width-limited 343 px; laptop 602/702 px). `layout-test.mjs` failed 5/11 on the old build, passes 11/11 (WebKit + Chromium); Analyze set-up taps land on the right square sideways in both engines.

## NOT verified
- Kits of 2026-12-31: checked in WebKit and Chromium on the emulators only, not on a real iPhone or the live database.
- Real-table look on Tim's iPhone; no 3-D camera tilt (taps map by screen rect, a tilt would mis-map them).
- On Tim's real iPhone (only Safari's engine at iPhone size, headless). Sounds never heard by a person (headless WebKit on Windows has no Web Audio; Chromium counted 7 real plays).
- Sounds/effects in a browser: only the play tab vs computer (error, double jump, crown, win) was driven; puzzles, analyze, online turn chime and draw sound are covered by node tests / code reading only.
- Edge pass: two real phones online (host leaves, AFK, slow network), a long emoji name online, page left in the background 10 min; the two-tab fix only in one browser profile.
- Fit pass 2026-11-27: headless only (WebKit phones, Chromium laptops); the 46 px sideways tab bar not seen on a real iPhone (safe-area inset adds to it there).
- FMJD 2024 extra 5-move rule (lone king on the long diagonal) not implemented.
- Russian/Brazilian perft has no published table to compare with (engine and rules generator agree).
- Strength numbers for the other rule sets (only American measured).
- Home-screen app (2026-10-27): never added to a real iPhone home screen; offline + new-build pickup checked only headless (WebKit/Chromium) against a Pages-like local server and the live worker. The "New version — tap to reload" pill is the kit's plain look; Tim hasn't seen it.

- Improvement pass: guided game, Daily, ballot, share link and My stats checked only headless (WebKit 393×659, 659×393, 320×568, 1440×900). (Fixed 2026-10-28: on short phones My stats / Daily now sit in the Rules row.) On phone landscape (659×393) Start still sits below the fold; the setup scrolls inside its own area, as before.
- Wave 3: new rule sets never played by a person; Italian/Spanish draw limits partly our choice (docs/rules-check.md); strength ladder measured only for Hard vs Medium on Italian and Pool (small samples); the YouTube videos' content not watched (titles/channels checked via oembed); online rooms with a new rule set not tried on two phones. Shared links never opened from a real message app. (Expert vs Hard was only 56%; 83% since the 2026-12-01 Expert.)

- Stronger Expert (2026-12-01): only American/Casual measured; the full-budget sample is 38 games; Casual's lower levels not re-measured after the search fix; the page test (WebKit 393×659 and 1440×900, 11 moves each vs Expert, no console errors) ran on a saturated laptop, so its wait times (up to 20 s, Medium too) say nothing about phone speed: phone speed is reasoned from CPU time (~1.5 s here, same as the old Expert). Expert's 3v5 and 1v5 rows in the strength table are still from the old Expert (see MEASURED note).

## Rejected / parked
- ~~Endgame databases~~ — see `docs/ideas.md`. Elo (now a local rating in My stats) and the 3-move ballot were built in the 2026-10-27 pass at the manager's brief. ~~Clocks~~ — only wanted for online rooms, and `js/online.js` is not ours to change.
