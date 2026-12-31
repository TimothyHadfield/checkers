# Checkers Lab — session log

## 2026-10-20 — first build (builder agent for the portfolio manager)
- **Asked:** Tim: "add risk, clue, battleship, connect four, stratego, clue, checkers, pandemic, splendor, king of tokyo, 7 wonders, and evolution to the list of games." Manager brief: American checkers exact rules plus International, Russian, Brazilian and a casual house rule; strong worker engine with measured levels, eval bar and points-lost study mode; online seats via `_online`.
- **Built:** rules.js (all five rule sets with official draw rules), engine.js (typed-array PVS search in a Web Worker), five measured levels, coach/review/analyze/puzzles/settings tabs, online rooms, 158 generated puzzles, docs/rules-check.md, docs/ideas.md, icon.
- **Verified:** 38 node tests (perft equals published counts), mutation check (each deliberate breakage caught), full games played by tapping in WebKit at 393 px and 1280 px, screenshots of every tab, no console errors or horizontal overflow, fresh-agent QA pass, live URL checked.
- **QA fixes:** phone Back closes sheets/online screen first; setup scrolls inside on short phones; room code paste tolerant; no undo after resigning.
- **Open:** Tim's look on his phone; strength of the non-American rule sets not measured.

## 2026-10-20 — design pass (builder for the portfolio manager)
- **Asked:** Tim: "once you're finished with all the games, review them again for design improvements especially visually." Plus three QA display bugs.
- **Built:** CSS polish in index.html (turn pill, setup fit, centred desktop setup, game-over pop-in, clearer glows, bigger arrows and ? hit areas, laptop side text); app.js: Review board size on phone, Review during a fresh/online game, puzzle tries remembered.
- **Verified:** before/after WebKit screenshots at 393×659, 1280×800, iPhone SE; bugs seen before, gone after; 38 node tests pass.

## 2026-10-20 — sounds, celebrations, animations (builder for the portfolio manager)
- **Asked:** Tim: "add opptional sounds ... win celebrations, and other fun annimations ... customizable in the settings".
- **Built:** js/fx.js (shared 1.0.3, unchanged), js/sfx.js (event map), app.js hooks (move hops, lift-off, crown, +N, errors, online turn chime, end celebration, puzzle big), Sound & effects panel in Settings, fx-still/fx-fast CSS.
- **Verified:** tests/fx.test.js failed without sfx.js, passes now (42/42 total); WebKit+Chromium page script (scratchpad design/checkers-fx/check.mjs): old build has no FX; new: error+shake, capture×2, ding, win; Sound off 0 real plays; Animations off 0 running animations; no console errors or overflow at 393 and 1280.
- **Open:** Tim hearing it on his iPhone.

## 2026-10-20 — real-table look (builder for the portfolio manager)
- **Asked:** Tim: "make sure that each of the games also have a look to them so that the game ... looks almost identical to how the board or card layout looks like in real life ... like you're looking through a camera that is connected to a user's glasses".
- **Built:** wooden table under a game in progress (shared `_table` kit copied unchanged to css/table.css + js/table.js); walnut-framed board with grain; checkers drawn as real discs (side wall, fluted rim, rings), kings two discs stacked; captured checkers stacked on the table in front of the capturer and taken ones fly there; helpers as smoked glass, laptop move list as a paper scoresheet; phone-landscape layout (board left). fx.js recopied (1.0.3, data-fxspeed). `.gitattributes` keeps the shared copies LF.
- **Verified:** WebKit before/after shots (setup, mid, late, end, 10×10, Russian) at 393×659, 1280×800, 320×568, 659×393: no overflow, no page scroll, no console errors; capture tap → piece flies to pile, count 1→2 (animations on and off); reviewer agent two rounds; 42/42 node tests.
- **Open:** Tim's look on his phone; no 3-D tilt (tap mapping).

## 2026-10-20 — edge-case pass (builder for the portfolio manager)
- **Asked:** Tim: "Could you focus on making each game perfect especially in scenarios that the game doesn't expect or are a little weird."
- **Built:** `_table` 1.0.1 recopied; app.js: no moves while a draw offer is open (+ message), two-tab sync, Back closes confirm boxes, Analyze route choice + slide guard, Review analysis survives an engine failure, lapsed draw answer, puzzle solution route; index.html: player rows never cut the name (count line shortens, stacks slide together).
- **Verified:** 50 scenarios / 57 WebKit checks (scratchpad `edge/checkers/edge.mjs`, results-*.json, shots/): 9 failed before, all pass after; 42/42 node tests; layouts at 320×568, 393×659, 659×393, 568×320, 640×400, 1280×800, 1920×1080.
- **Open:** real online play on two phones; Tim's look at the squeezed captured stacks.

## 2026-10-21 — visibility pass (builder for the portfolio manager)
- **Asked:** Tim: "for a lot of the games the cards or board layout is too small to easily see what's going on ... Fix this so the view of what's happening and where everything is is very clear."
- **Built:** app.js: Review on phone puts the graph between « ‹ and › » (board 197 → 312 px); Review/Analyze/Puzzles sideways get a board-left layout (182 → 297 px, nothing under the tab bar); king crown 56% → 78%. index.html: `.rvnav`, `.split.land` CSS; app.js?v=7.
- **Verified:** audit + before/after WebKit shots at 393×659, 320×568, 659×393, 1280×800, 1440×900 (scratchpad `vis/checkers/`); layout-test.mjs 5 fails before, 11/11 after in WebKit and Chromium; sideways set-up taps hit the right square; 42/42 node tests; one reviewer agent.
- **Open:** Tim's look; the Play board on a portrait phone is width-limited (343 px), no zoom added.

## 2026-10-27 — home-screen app + offline (`_pwa` kit pilot, builder for the portfolio manager)
- **Asked:** Tim: "start building every single improvement you can think of after your competitor analysis." Plan item 3: installable on the iPhone home screen + offline play vs computer, never a stale build.
- **Built:** copied `sw.js`, `js/pwa.js`, `tools/pwa-check.mjs`, `tools/make-icons.mjs` from `_pwa` 1.1.0; `manifest.webmanifest` (name "Checkers Lab"), `icons/` (192/512/maskable; apple-touch-icon kept); head tags; `PWA.safeToReload` + `window.CkApp` test hook at the end of app.js; app.js?v=8, pwa build 8.
- **Verified:** `node tools/pwa-check.mjs` 3/17 before → 18/18 (WebKit and Chromium 393×659): offline cold open, a move answered by the computer (Web Worker) offline, weak signal, new deploy picked up in one load, mid-game pill, safe-point auto-reload. 42/42 node tests.
- **Open:** real iPhone home-screen app; Tim's look at the pill.

## 2026-10-27 — improvement pass (builder for the portfolio manager)
- **Asked:** Tim: "start building every single improvement you can think of after your competitor analysis" and "I want to make our boardgames the best in every single metric we can." Brief: Hard ≥65% vs Medium (was 56%), whole ladder checked, varied openings; `_pwa` 1.2.0 byte-identical, add `_profile` 1.1.0 + `_coach`; rival variants behind options; steal: share a game as a link, a local rating on Play (clocks only for online rooms: skipped, online.js untouched).
- **Built:** kits copied verbatim; My stats (Elo on the Level label, awards, streak, Daily tab); Daily game (today's ballot opening vs Hard, no Undo); 3-move ballot switch in Settings (264 engine-checked openings); guided first game + full rules sheet for all 5 rule sets; Share button in Review (`#g=` link opens the game in Review); Medium noise 15; Hard/Expert vary their first 8 plies; quit after your first move = loss; Hint/Undo = unrated; offer card closes when a game starts.
- **Verified:** 48/48 node tests (new `tests/improve.test.js` fails on the old build); ladder re-measured 48 games/pair (Hard vs Medium 56% → 76%); `node tools/pwa-check.mjs` 18/18 WebKit; WebKit flows 25/25 at 393×659 + 320/659-wide/1440 shots, no overflow, no page errors.
- **Open:** Tim's look at My stats / Daily / guided game; Expert vs Hard only 56%; real-phone share sheet.

## 2026-10-28 — wave 3 "just make the games better" (builder for the classic group manager)
- **Asked:** Tim: "Go ahead and go through each project adding features or changing things that you think should be changed ... Maybe it's just adding variations like common house rules ... Just make the games better." Brief: more rule sets (Pool, Italian, maybe Spanish/Czech), a "kings fly" house rule, YouTube videos in the rules, My stats/Daily on short phones, practical settings if missing.
- **Built:** rules.js + engine.js: Pool, Italian (men can't take kings; Italian capture priorities), Spanish, Kings fly; Pool/Spanish 13-move rules; mirrored Italian/Spanish board on screen. Play: "More rules" tile + sheet (one line each). Rules sheet: Videos (5 links, oembed-checked) + 4 new sections. Short phones: My stats / Daily in the Rules row. 103 new puzzles (append mode in make-puzzles.js). Czech skipped (thin sources). Settings already had show-moves, square names, turn board, sound/animation speed and remembered setup, so no new settings.
- **Verified:** tests/variants.test.js 17 tests (13 failed on the old build), 65/65 suite, pwa-check 18/18 WebKit; WebKit shots 393×659, 320×568, 659×393, 1280×800, 1440×900 (scratchpad `w3ck/after/`): no overflow, no page errors, Italian board's bottom-right is a playing square, a tapped move lands; My stats visible on 320×568 and landscape (was hidden); Hard vs Medium 24 games: Italian 81%, Pool 73%.
- **Open:** Tim's look; landscape Start still below the fold (scrolls inside, as before); full ladder for the new rule sets.

## 2026-10-28 — wave 3 kit sweep (builder A2): `_coach` 1.2.0 + `_pwa` 1.4.0 copied, offer `place:'auto'` avoiding Start; 65/65 tests, pwa-check 18/18, offer/settings rect checks pass at 393/320/659×393.

## 2026-11-27 — fit pass (builder for the portfolio manager)
- **Asked:** Tim: "spacing, sizing, and making sure the user can actually see the full screen and everything ... go through every game". Brief: board as big as the screen allows, squares ≥ 36 px, status readable.
- **Built:** phone sideways only: 46 px tab bar + 6 px view padding, `landBoard` uses the real padding (board 297 → 315 px). New `tests/fit-ui.mjs` (crowded American + International midgames, early game, 5 sizes).
- **Verified:** fit-ui failed 1 (10×10 squares 29.7 px sideways) on the old build, 135/135 after; 65/65 node tests; pwa-check 18/18 WebKit; other tabs sideways no overflow. Shots: scratchpad `checkers-fit/before`, `after`.
- **Open:** 10×10 on iPhone SE stays 27 px squares (width limit); real iPhone not seen.

## 2026-12-01 — stronger computers (builder for the portfolio manager, games-AI wave)
- **Asked:** Tim: "could you also deploy a bunch of agents to work on making the computers a lot better at the board and card games? I eventually want to make them all basically perfect, but let's just start with very very good for now, unless you think there's a better path to perfect."
- **Decided:** perfect American checkers needs the ~100 GB solved-game databases, not possible on a phone; went for a learned evaluation (Texel tuning, the cheap cousin of KingsRow/Scan) + a leaner search, in the existing Expert level, same CPU time per move. Strong search only where it measured better (American, Casual); other rule sets keep the old Expert exactly. Continued an earlier builder's unfinished worktree (arena, frozen baseline, half-built search2).
- **Built:** engine.js `search2` + tuned evaluation (`TUNED`), `levels.js` Expert = 400k nodes strong (+ `oldOpts`, `STRONG_RULES`), `tests/arena.mjs`, `tests/baseline-ai.js` (frozen), `tests/strength.test.js` (4 of 6 failed on the old build), `tools/texel-games.js`, `tools/texel-tune.js`, `docs/ai-strength.md`. Casual bug: quiet leaves returned "at most alpha", every move scored as a forced win; fixed, 40 Casual puzzles regenerated (sampled answers were 1.5–4 men worse than the best move).
- **Verified:** arena new vs old Expert: full budget 73.7% / 38 games (22-12-4, 63.4–83.9%), ×0.25 77.4% / 62 games (70.5–84.4%); old vs old 56.7% (even). CPU per decision 1,504 ms vs old 1,484 ms. Node suite (see progress); page: WebKit 393×659 and 1440×900, Expert game, 11 moves each, computer answered every time, no console errors.
- **Open:** tune the other rule sets; Expert 3v5/1v5 table rows not re-measured; see docs/ai-strength.md §5.

## 2026-12-30 — friend ratings, slices 1 and 2 (builder)
- **Asked:** Tim: "proceede with your recommended picks of improvements" (play friends online, with ratings, records against each other and invites). Plan: `_profile/docs/friends-elo-plan.md`, phase 4.
- **Built:** kit 2.1.1; online games logged by match id (a second game on a repeated room code is no longer lost); Invite button in the lobby.
- **Verified:** node suite 71/71; `_online/test/invite.browsers.mjs` two WebKit browsers, two games on code 42: passes, old build fails.

## 2026-12-30 — friend ratings, slice 5 (builder)
- **Built:** kit 2.4.0. An online game between two signed-in friends shows "You 1–0 Sam · Rating 1220 (+20)" on the end card; while it is on: "Rated" mark, no eval bar or coach, no computer takes an away seat, leaving asks first and is a loss (also resigning, as before). Rated = American only; the other rule sets count head-to-head.
- **Also:** game-pwa 1.5.0 copied (no more false "new version" that could reload mid-game); the phone's Back closes My stats (profile kit 2.3).
- **Verified:** node suite 71/71; two real browsers against the emulators with `_online/test/match.browsers.mjs checkers` (old build shows nothing).

## 2026-12-31 — kit pilot, build 32 (builder `kit-pilot`)
- **Asked (manager, from the code review Tim ordered):** profile 2.5.2, online.js ff38d24e, fx 1.0.4 in three pilot games, proven in real browsers before going live.
- **Built:** the kits; the table is kept through a reload with no internet; Back cancels a join; no empty message after leaving a join; a table just left can't come back on the screen.
- **Verified:** `kit-browser-check.mjs`, WebKit and Chromium on the emulators: a finished game counts once (reload, second device), leaving and coming back, reload offline, a host who is away, old and new version in one room, an old 159-game record unchanged after the update, screenshots 393 and 1440. The live version failed the offline reload, the away host and the backup check. A forced last picture after leaving brings the table back without the new guard and not with it. Node tests 65/65.
- **Found:** profile 2.4.3 could never back up two or more waiting months; fixed by the kit's owner in 2.5.2.
