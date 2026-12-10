# ADR 0003: Storing repertoires in SQLite

- Status: accepted
- Date: 2026-12-10
- Task: 10 (SQLite layer)

## Context

The spec stores repertoires as a move tree (`nodes`), with spaced-repetition state per line (`lines`, keyed by the leaf node). The curated openings ship inside the app (`src/core/openings/`) and will change between releases: task 18 grows the set from 1 opening to 10-15. Users' progress on those lines must survive updates.

## Decisions

**Numbered migrations, tracked by `PRAGMA user_version`.** `src/main/db/schema.ts` holds an append-only list of SQL migrations. Each runs in a transaction and bumps `user_version`. A database from a newer app (a higher version than this app knows) is refused instead of being misread.

**One root node per repertoire.** The start position is stored as a node with no parent and no move. Every move then has a parent, so a plain unique index on `(repertoire_id, parent_id, san)` stops merges from duplicating moves. (With first moves having a NULL parent, SQLite would treat every NULL as distinct and let duplicates through.) A partial unique index allows only one root per repertoire.

**Curated openings are synced on every launch, skipped when unchanged.** Each curated repertoire stores a SHA-256 hash of its shipped content. On launch, an opening with a matching hash is skipped. A changed one is merged:

- new moves are added
- annotations are updated
- new leaves get a line
- existing nodes and lines, and the progress on them, are kept

The whole opening is written in one transaction, so a bad opening leaves nothing half-written.

**The renderer rebuilds the tree from rows.** `getRepertoire` returns the moves, parents first, and `treeFromMoves` (core) replays them through chess.js. A corrupted row fails loudly at load instead of producing a wrong drill. The renderer no longer imports the curated openings; only the main process does, to seed the database.

**Explicit data folders skip the `-dev` suffix.** Dev runs keep their data in `<userData>-dev`, apart from an installed app (ADR 0002). When the app is started with `--user-data-dir` (as the end-to-end tests do, one folder per test), that folder is used as is.

## Consequences

- A curated line that a later release makes longer keeps its old `lines` row, whose leaf now has children. The scheduler (task 11) must only drill lines that still end at a leaf.
- A move removed from a curated opening stays in users' databases. Removing moves would mean deleting progress, which isn't worth it for a curated set that should only grow.
- The spike's `app_meta` table stays in databases created before this change. It's unused and harmless.
