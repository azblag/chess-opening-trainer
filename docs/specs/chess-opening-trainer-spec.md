# Chess Opening Trainer — Spec

_Date: 2026-12-09 · Status: In Progress

## Summary

A sleek desktop app for learning chess openings. You drill a repertoire line move by move against a bot that plays the book replies, and get corrected and taught as you go. Once the book runs out, you keep playing the position against Stockfish so you learn the plans, not just the moves. It's a personal learning tool and a portfolio project, built to be downloaded and tried from GitHub Releases.

## Goals

- Memorize opening lines efficiently. Spaced repetition decides which lines you see.
- Understand _why_ moves are good: written annotations, engine eval, and a post-game review.
- Practice the middlegame that follows each opening against a bot whose strength you set.
- Look and feel like a polished, professional chess tool.
- Portfolio quality: a clear README with a demo, tests and CI, installers for all three OSes, and a clean PR history.

## Non-goals (out of scope for v1)

- Online play, accounts, or cloud sync
- Human-like bots (Maia/lc0)
- Live opening statistics from the Lichess Explorer API
- Opening summary cards (plans, pawn structures, traps)
- A light theme or board/piece themes
- A web/browser build
- Code signing of installers

## Anti-goals

- Drills that feel slow or laggy. Engine checks must not make the board feel sticky.
- A "Stockfish says so" app that shows numbers without explaining ideas
- A cluttered UI. The board stays the center of attention.

## Users & usage

- One user (you), playing locally on a desktop, offline.
- Short sessions: drill a few due lines, spar a little, then review.

## Requirements

### Must have (v1)

- **Opening library:** about 10-15 curated openings with annotated lines for both colors, shipped with the app.
- **PGN import:** import a repertoire file (variations included), merge it into a repertoire tree, and show an import summary.
- **Drill mode:** you play your side. The bot plays book replies and prefers your weakest or most overdue branches. Your moves are checked against the book.
- **Off-book judging:** a non-book move within 0.3 pawns (configurable) of the book move counts as "playable, not your line" and you retry. A worse move shows the eval drop and the refutation, then you retry.
- **Spar mode:** when the book ends, play continues against Stockfish for N moves past the book (default 12, configurable), then goes to the review.
- **Bot strength:** an Elo slider from about 800 to 2500.
- **Engine aids:** an eval bar and a best-move arrow, shown on demand.
- **Post-game review:** your moves classified as inaccuracy, mistake, or blunder by eval drop. Click one to see the better move.
- **Progress:** per-line accuracy, review schedule, and lines due today, stored in SQLite.
- **UI:** dark theme, a large board in the center, a slim side panel (moves, annotations, controls), an eval bar beside the board, and subtle animations.

### Added after v0.9 (planned 2026-12-10)

- **Undo:** take back moves in drills, spars and free play (button and Ctrl+Z), as far back as the start. In a drill each press takes back your move and the bot's reply. A mistake still counts after it's undone.
- **Choose the opponent's reply:** a "You choose" switch in drills. When on, the bot waits on its turn and the panel lists its options: the other book replies, the engine's top 3 replies outside the book, and known traps for the opening. A reply outside the book starts a coached spar.
- **Coached spar:** play on against Stockfish from the sideline. "Show me how to punish it" reveals the engine's best answer on your turn. At the end, a verdict compares the eval before the opponent's dubious move with the final one ("You kept the edge (+1.8)").
- **Curated traps:** 1-3 known traps or dubious replies per bundled opening, each with a note on how to punish it. Offline; bundled openings only.
- **Show my best move (setting, off by default):** after a wrong drill move, arrows for your book move and the engine's best (if it differs), in different colors. In a spar, the same after any move that loses 50+ centipawns.

### Nice to have (later)

- Opening summary cards
- An adaptive bot strength
- Light and board themes
- Maia human-like bot
- Lichess Explorer stats for popularity-weighted replies
- Exporting the repertoire as PGN
- A stats dashboard (accuracy trends)

## Main flow

1. Launch the app. The home screen shows the repertoires (White and Black), the lines due today, and buttons for Start drill and Import PGN.
2. Pick a repertoire or opening and press **Drill**. The board is oriented to your color.
3. On your turn, play a move:
   - It's in the book: show a ✓ and the annotation if there is one. The bot replies with the branch you're weakest on or that's most overdue.
   - It's off the book: the engine judges it. A playable move shows "Good move, but your line is X", and you retry. A bad move shows the eval drop and the refutation, the mistake is recorded, and you retry.
4. The book line ends, so the line's drill result goes into the scheduler. A prompt asks whether you want to "Continue sparring?" (the default is yes).
5. In spar mode, Stockfish plays at the slider's Elo for N moves. The eval bar and hints are available on demand.
6. After N moves (or when you press End), the post-game review lists the classified mistakes. Click one to see the position and the better move.
7. Back on the home screen, the due counts and accuracy are updated.

## Data

- **Inputs:** the curated opening data (bundled JSON or PGN in the repo) and user-imported PGN files.
- **Storage:** a SQLite file (better-sqlite3) in the OS app-data folder.
  - `repertoires` (id, name, color, source)
  - `nodes` (a move tree: id, repertoire_id, parent_id, fen, san, annotation). Unique on (repertoire_id, parent_id, san) so merges don't duplicate.
  - `lines` (a path from the root to a leaf, keyed by the leaf node) with SRS fields (ease, interval, due_at, reps, lapses)
  - `attempts` (line_id, timestamp, mistakes, result)
  - `games` (spar games: PGN, bot Elo, review data)
  - `settings` (key/value: off-book threshold, spar length N, default Elo)
- **Sensitive data:** none.

## Edge cases & error handling

| Situation                                                                  | Agreed handling                                                                                                                                           |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A PGN has an illegal move partway through a game                           | Keep the game up to the bad move, report it as "truncated at move X"                                                                                      |
| A PGN repeats lines you already have                                       | Merge them into the existing tree with no duplicate nodes. The summary shows the count merged.                                                            |
| A malformed or empty PGN file                                              | Show the import summary with 0 imported and the reason. No partial repertoire is created. _( assumed)_                                                    |
| Stockfish fails to load or crashes                                         | Restart it once automatically. If that fails, show a banner. Drills fall back to strict book-only checking; sparring, evals, and the review are disabled. |
| An off-book move needs engine analysis                                     | A short time-limited analysis (about 300-500 ms). If the engine is unavailable, it counts as a plain wrong move. _(timing assumed)_                       |
| A user plays an off-book move that's equal to the book move                | "Playable, not your line" is shown, it isn't counted as a mistake, and you retry. _(not counting it is assumed)_                                          |
| Spar game ends in mate or a draw before N moves                            | End early and go straight to the review _( assumed)_                                                                                                      |
| A repertoire with a branch for _your_ side (two of your moves at one node) | Both moves are accepted as book moves _( assumed)_                                                                                                        |
| The app is closed mid-drill                                                | The attempt is discarded and the scheduler isn't updated _( assumed)_                                                                                     |

## Technical approach

- **Electron + TypeScript**, scaffolded with electron-vite _( assumed: fast dev server and HMR with a standard main/preload/renderer layout)_. This is outside your usual C#/Java stack, chosen because it has the best chess libraries.
- **chess.js** for move rules, SAN/FEN, and PGN basics. A custom PGN parser or tree builder is likely needed for nested variations (RAVs).
- **chessground** (Lichess's board) for the board, drag and drop, arrows, and animations.
- **Stockfish (wasm)** in a Web Worker, wrapped in a small UCI client (`EngineService`) that handles:
  - queuing analyze/bestmove requests
  - timeouts
  - restart on crash
- **Bot strength mapping:** the slider maps to `UCI_LimitStrength` + `UCI_Elo` at 1320 and above. Below that it uses `Skill Level` plus a shallow depth, because Stockfish's UCI_Elo floor is about 1320.
- **better-sqlite3** in the main process, exposed to the renderer through typed IPC in the preload script. Its prebuilt Node-API binaries load in Electron without a rebuild ([ADR 0002](../adr/0002-packaging-and-sqlite.md)).
- **Core logic in pure TS modules, independent of the UI** (so it can be tested):
  - `RepertoireTree` (build, merge, enumerate lines)
  - `PgnImporter`
  - `Scheduler` (SM-2)
  - `MoveJudge` (book check + engine threshold)
  - `ReviewClassifier`
- **License:** chessground and Stockfish are GPL-3.0, so the repo is **GPL-3.0** _( assumed: this is required when distributing them)_.

## Security, performance, deployment

- **Security:** local only. The renderer runs with `contextIsolation` on and `nodeIntegration` off, and only the preload script reaches the DB.
- **Performance:** a book check must be instant. Engine judging should take under about 500 ms. The post-game review runs in the background with a progress indicator.
- **Deployment:** electron-builder in a GitHub Actions matrix (Windows, macOS, Linux) builds installers when a `v*` tag is pushed and attaches them to GitHub Releases. The builds are unsigned, and the README explains the OS warnings.

## Testing

- **Vitest unit tests** cover:
  - PGN parse and merge (truncation, duplicates, variations)
  - `RepertoireTree` line enumeration
  - `Scheduler` intervals
  - `MoveJudge` with a mocked engine (book, playable, bad, engine down)
  - `ReviewClassifier` thresholds
  - Elo → UCI option mapping
- **Playwright (Electron) smoke tests:** launch the app, start a drill, play the first book move, and check for the ✓.
- **Manual checks:** feel and animation, plus installers on each OS before v1.0.

## Portfolio polish

- **README & demo:** a one-line pitch, a GIF of a drill turning into a spar and then a review, screenshots, download links to Releases, setup from a clean machine (Node LTS, npm), a CI badge, and a license note.
- **Tests & CI:** GitHub Actions on every push and PR runs typecheck, lint (ESLint + Prettier), Vitest, and the Playwright smoke test (Linux, xvfb).
- **Deployment:** GitHub Releases installers for Windows, macOS, and Linux, built when a tag is pushed.
- **Git workflow:** a feature branch per task, PRs with CI checks, squash-merge, and Conventional Commits. `.gitignore` goes in from the first commit.

## Decisions log

- **Practice loop:** drill, then spar _(decided by user)_
- **Opening source:** curated set + PGN import _(decided by user)_
- **Bot:** Stockfish with strength levels _(decided by user)_
- **Stack:** Electron + TypeScript _(decided by user)_
- **Off-book moves:** judged by the engine _(decided by user)_. The threshold of 0.3 pawns is _ assumed_ and is configurable.
- **Bot reply choice:** weakest or most overdue first, using spaced repetition _(decided by user)_. SM-2 as the algorithm is _ assumed_.
- **Explanations:** annotations + eval/best move + post-game review _(decided by user)_
- **Storage:** SQLite _(decided by user)_
- **PGN errors:** keep the valid part, merge, report _(decided by user)_
- **Engine failure:** degrade to book-only + auto-restart _(decided by user)_
- **Spar length:** N moves past the book, then review _(decided by user)_. N = 12 by default is _ assumed_.
- **Strength control:** Elo slider _(decided by user)_
- **Look:** dark and board-centric _(decided by user)_
- **Distribution:** GitHub Releases for Windows, Mac, and Linux _(decided by user)_
- **Testing:** Vitest + Playwright smoke _(decided by user)_
- **Git:** feature branches + PRs + Conventional Commits _(decided by user)_
- **Review thresholds:** an eval drop of 50 / 100 / 200+ centipawns marks an inaccuracy / mistake / blunder _( assumed: common convention)_
- **Undo:** everywhere, unlimited; a drill mistake still counts after undo; a spar keeps only the moves that stand _(decided by user)_. Undo is off while a move is being judged, and a drill run is scored once, at its first finish _(assumed)_.
- **Opponent's reply:** chosen from a panel when "You choose" is on: book replies, engine top 3, curated traps _(decided by user)_. Engine options use a 300 ms multi-line search and leave out moves already in the book or losing outright _(assumed)_.
- **Off-book replies:** lead to a coached spar with an eval verdict _(decided by user)_.
- **Trap data:** hand-written for the bundled openings, offline _(decided by user)_.
- **Show my best move:** book move + engine best; a setting, off by default, for drills and spars _(decided by user)_.
- **Engine down:** the new features fall back to book moves and traps _(decided by user)_.

## Open questions

- ~~Which 10-15 openings go in the curated set, and how deep should the lines go?~~ Decided: the classical mix, 11 openings (White: Italian, Ruy Lopez, Queen's Gambit, London, English; Black: Sicilian, Caro-Kann, French, QGD, Slav, King's Indian), 3-5 annotated lines each, 4-12 moves deep _(decided by user)_.
- Does one "line" in the scheduler equal one root-to-leaf path, or are lines grouped by opening chapter?
- Should "playable, not your line" moves be offered for adding to the repertoire?

## Risks

- **Stockfish wasm in Electron:** multithreaded builds need SharedArrayBuffer (COOP/COEP headers). Run a spike first. Fallback: the single-threaded "lite" build, or a native Stockfish binary started from the main process. **Resolved by the task 3 spike ([ADR 0001](../adr/0001-stockfish-wasm-in-electron.md)); still to verify in a packaged app in task 4.**
- **better-sqlite3 native rebuilds** across 3 OSes in CI. Spike it during packaging setup (task 4).
- **PGN variation parsing:** chess.js only partly handles nested variations. Plan a custom tree parser with thorough tests.
- **Low-Elo bot plays unnaturally:** throttled Stockfish mixes strong moves and random blunders. Accept this for v1; Maia is listed under nice-to-have.
- **Writing and checking the annotations** for 10-15 openings takes time. Start with 3 openings and grow the set.

---

## Task plan

The order builds a thin working slice first (board → engine → one drill), then adds features. Each task is its own branch and PR.

- [x] 1. **Repo setup:** electron-vite + TypeScript scaffold, `.gitignore`, GPL-3.0 LICENSE, README stub, ESLint/Prettier, Conventional Commits note — _done when: `npm run dev` opens an empty window and the repo is pushed to GitHub_ — _React renderer chosen_
- [x] 2. **CI:** Vitest + GitHub Actions (typecheck, lint, test) on push/PR — _done when: CI is green on a trivial test and the badge shows in the README_
- [x] 3. **Spike: Stockfish wasm in a Web Worker** inside Electron. Get a bestmove for the start position and confirm whether the threaded build works — _done when: the engine replies in the dev app; findings noted in the README or an ADR_ — _see [ADR 0001](../adr/0001-stockfish-wasm-in-electron.md): both builds work; lite single-threaded is the default_
- [x] 4. **Spike: packaging.** electron-builder + better-sqlite3 build and launch on Windows, with the CI matrix building all 3 OSes as artifacts — _done when: an installer downloaded from CI opens the app and creates the DB_ — _see [ADR 0002](../adr/0002-packaging-and-sqlite.md): no native rebuild needed; packaged smoke test passes on all 3 OSes_
- [x] 5. **Board UI:** chessground in a dark, board-centric layout with a side panel, legal moves from chess.js, and a move list — _done when: you can play both sides of a legal game by hand_ — _includes promotion picker, undo, flip, new game; game rules helpers in `src/core/game.ts`_
- [x] 6. **`EngineService`:** a UCI client with a request queue, timeouts, auto-restart, an "engine down" state, and Elo → UCI option mapping (unit-tested with a fake engine) — _done when: tests pass and the eval bar shows a live eval in the app_ — _`src/core/engine/`; the eval bar sits left of the board, with a show/hide switch and an engine-down state_
- [x] 7. **`RepertoireTree` + the first curated opening** (one line set as JSON/PGN). Build the tree and enumerate lines, with tests — _done when: tests enumerate the expected lines_ — _`src/core/repertoire/` + `src/core/openings/`; curated lines are PGN movetext in TS files; first opening: Italian Game (White, 4 lines)_
- [x] 8. **Thin slice: strict drill.** Play your side of one curated line; the bot plays book replies; wrong moves are rejected and you retry — _done when: you can finish a full line in the app_ — _`src/core/drill/`; Drill / Free play switch in the panel, a "Show move" hint (counts as a mistake), bot replies chosen at random until the scheduler (task 11)_
- [x] 9. **Playwright Electron smoke test** for the drill, added to CI (xvfb) — _done when: CI runs it green_ — _`e2e/` + `playwright.config.ts`; a separate "End-to-end (Electron)" CI job_
- [x] 10. **SQLite layer:** schema + migrations, typed IPC through preload, and the curated set seeded on first run — _done when: repertoires load from the DB after a restart_ — _see [ADR 0003](../adr/0003-repertoire-storage.md): migrations via `user_version`, curated openings synced by content hash; an e2e test edits the DB between launches_
- [x] 11. **`Scheduler` (SM-2):** record attempts, compute due dates, pick the weakest or most overdue branch for bot replies, with tests — _done when: tests pass and missed branches come back sooner in the app_ — _`src/core/scheduler/`; any mistake fails a line (due again at once); the bot steers to the branch with the most urgent line (overdue + weakness, then new, then not yet due)_
- [x] 12. **`MoveJudge`:** engine-judged off-book moves (threshold setting, "playable" vs refutation, engine-down fallback), with tests — _done when: all four cases behave as specified_ — _`src/core/judge/`: two ~200 ms searches (played move vs book moves); threshold stored in `settings` (0.3 pawns by default); live eval pauses while judging_
- [x] 13. **Annotations display** in the side panel during drills — _done when: annotated moves show their notes_ — _notes sit in the move list under the move they explain, like a printed opening book; the newest is highlighted_
- [x] 14. **Spar mode:** continue past the book against Stockfish at the slider's Elo for N moves, with a best-move arrow on demand — _done when: a drill flows into a spar and stops after N moves_ (e2e: N set to 2; also covers the best-move arrow and sparring being off while the engine is down. Saving spar games waits for task 15.)
- [x] 15. **Post-game review:** background analysis, `ReviewClassifier` (tested), and a clickable mistake list showing the better move — _done when: the review lists the classified moves after a spar_ (e2e: two hung pieces show up as blunders, with the position and better move on click; the game and its review are saved to `games`. Evals are capped at ±10 pawns before comparing, so a won game staying won isn't a blunder.)
- [x] 16. **`PgnImporter`:** nested variations, truncate at an illegal move, merge duplicates, and a summary screen, with thorough tests — _done when: a messy real-world PGN imports with the right summary_ (`src/core/pgn/`: a forgiving parser plus the importer; the fixture `messy.pgn` has CRLF line endings, clock and arrow commands, 3-deep variations, `0-0`, glyphs, a set-up position, a repeated game, an illegal move and an unclosed comment. Imports go through a new Import tab, which also lists repertoires to drill until the home screen in task 17. Games from a set-up position are left out, as repertoires start from the opening position.)
- [x] 17. **Home screen:** repertoires, due-today counts, per-opening accuracy, and a settings panel (threshold, N, default Elo) — _done when: the main flow from the spec works end to end_ (e2e `home.spec.ts`: home, a setting changed, drill, spar, review, then home with the line scheduled and the accuracy counted. Home is set like a contents page, by color; "due today" counts lines due by the end of the local day, and new lines are shown apart. Accuracy is the share of drills passed. Import moved from a tab to a button on home.)
- [x] 18. **Fill out the curated set** to 10-15 openings with annotations (resolve the open question first) — _done when: every line passes a validity test (all moves legal)_ (48 lines in `src/core/openings/`. Besides legality, the tests check that every line ends on the user's move, each position has one answer for the user, every line has a note, and lines are 4-12 moves deep.)
- [x] 19. **UI polish pass:** animations, spacing, the engine-down banner, empty states, keyboard shortcuts (←/→ through moves) — _done when: a manual checklist passes_ ([docs/checklists/ui-polish.md](../checklists/ui-polish.md), with each item marked as checked by an e2e test or by eye. Move browsing also works by clicking a move.)
- [ ] 20. **Release pipeline:** a tag-triggered Actions workflow publishes installers for all 3 OSes to GitHub Releases — _done when: the `v0.9.0` release has 3 working installers_
- [x] 21. **Undo:** take back moves in drills and spars (button + Ctrl+Z; Ctrl+Z in free play too). Drill undo keeps the mistake count; a spar saves and reviews only the moves that stand — _done when: e2e: a drill undo after a wrong move goes back a move pair with the mistake still counted, and a spar undo leaves the taken-back move out of the saved game_ (e2e `undo.spec.ts`. `undoMove` / `undoSpar` in core; a drill run is scored once, at its first finish, so undoing past the end and finishing again doesn't add an attempt. Undo is off while a move is judged.)
- [x] 22. **Show my best move:** a setting (off by default). After a wrong drill move, arrows for the book move and the engine's best; in a spar, the better move after a loss of 50+ centipawns — _done when: e2e: with the setting on, a wrong drill move shows the book arrow, and with it off it doesn't_ (e2e `show-best.spec.ts`. The switch is on the home settings panel; settings can now be on/off as well as numbers. In a drill the engine's choice gets a paper-white arrow beside the brass book arrow, only when it differs. In a spar each user move gets the same check as the review; a costly one adds a note with "Show me", which shows the position with the played (red) and better (brass) moves.)
- [x] 23. **Choose the opponent's reply:** multi-line engine search in `EngineService`, a "You choose" switch and reply panel (book replies + engine top 3), and a coached spar with "Show me how to punish it" and an eval verdict — _done when: e2e: choosing a book reply follows that branch, and choosing an engine reply starts a coached spar that ends with a verdict_ (e2e `choose-reply.spec.ts`. `multiPv` in `EngineService`; `src/core/coach/` picks the engine replies (top 3 outside the book, none more than 2 pawns below the best) and gives the verdict: kept if the final eval is within 0.5 pawns of the eval right after the reply. The "You choose" switch sits in the drill panel and is remembered; the scheduler's pick is marked "due first", and "Let the bot choose" plays it.)
- [x] 24. **Curated traps:** 1-3 traps per bundled opening with notes, offered in the reply panel — _done when: tests check every trap is legal, annotated and leaves the book, and the e2e plays one into a coached spar_ (20 traps in `src/core/openings/traps.ts`, 1-3 per opening. A trap belongs to a position, not an opening, so the Italian and Ruy Lopez share 2... f6 and 2... d5, and an imported repertoire that reaches one gets it too. The note shows on "Show me how to punish it" or at the end; the move lines in the notes were checked with chess.js.)
- [ ] 25. **README polish:** pitch, demo GIF, screenshots, download links, build-from-source steps, unsigned-app notes, CI badge, license — _done when: a stranger could install or build it from the README_
- [ ] 26. **Final pass:** close stale branches, update the changelog, tag **v1.0.0** — _done when: the v1.0.0 release is published_
