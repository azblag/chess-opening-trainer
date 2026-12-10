# core

Pure TypeScript logic with no Electron, DOM or React imports, so it can be unit-tested with Vitest and used by both the main and renderer processes.

Modules: `game` (board rules), `engine/` (`EngineService`, UCI parsing, Elo mapping), `repertoire/` (`RepertoireTree`, movetext parser), `openings/` (the curated set), `drill/` (the strict drill), `scheduler/` (SM-2 and reply choice). Still to come: `PgnImporter`, `MoveJudge`, `ReviewClassifier`.

Tests sit next to the code as `*.test.ts`.
