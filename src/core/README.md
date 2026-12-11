# core

Pure TypeScript logic with no Electron, DOM or React imports, so it can be unit-tested with Vitest and used by both the main and renderer processes.

Modules: `game` (board rules), `engine/` (`EngineService`, UCI parsing, Elo mapping), `repertoire/` (`RepertoireTree`, movetext parser), `openings/` (the curated set), `drill/` (the strict drill), `scheduler/` (SM-2 and reply choice), `judge/` (`MoveJudge`), `spar/` (play on past the book), `review/` (`ReviewClassifier` and the post-game review), `pgn/` (the PGN parser and `PgnImporter`), `coach/` (the replies to choose from in a drill, and a coached spar's verdict).

Tests sit next to the code as `*.test.ts`.
