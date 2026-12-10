// The database schema, as numbered migrations. `PRAGMA user_version` records how many
// have run; each new one is appended (never edit one that has shipped).

import type Database from 'better-sqlite3'

export const MIGRATIONS: readonly string[] = [
  // 1: repertoires as move trees, lines with spaced-repetition fields, attempts, games, settings.
  `
  CREATE TABLE repertoires (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    color        TEXT NOT NULL CHECK (color IN ('white', 'black')),
    -- 'curated:<opening id>' or 'import:<file name>'
    source       TEXT NOT NULL UNIQUE,
    description  TEXT,
    eco          TEXT,
    -- For curated openings: a hash of the shipped content, to resync after an update.
    content_hash TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  -- One root node per repertoire (san IS NULL) holds the start position; every move
  -- has a parent, so (repertoire, parent, san) is unique and merges never duplicate.
  CREATE TABLE nodes (
    id            INTEGER PRIMARY KEY,
    repertoire_id INTEGER NOT NULL REFERENCES repertoires (id) ON DELETE CASCADE,
    parent_id     INTEGER REFERENCES nodes (id) ON DELETE CASCADE,
    ply           INTEGER NOT NULL,
    san           TEXT,
    uci           TEXT,
    fen           TEXT NOT NULL,
    annotation    TEXT,
    CHECK ((parent_id IS NULL) = (san IS NULL))
  );
  CREATE UNIQUE INDEX nodes_move ON nodes (repertoire_id, parent_id, san);
  CREATE UNIQUE INDEX nodes_root ON nodes (repertoire_id) WHERE parent_id IS NULL;
  CREATE INDEX nodes_parent ON nodes (parent_id);

  -- A line is a path from the root to a leaf, keyed by the leaf.
  CREATE TABLE lines (
    id            INTEGER PRIMARY KEY,
    repertoire_id INTEGER NOT NULL REFERENCES repertoires (id) ON DELETE CASCADE,
    leaf_node_id  INTEGER NOT NULL UNIQUE REFERENCES nodes (id) ON DELETE CASCADE,
    ease          REAL NOT NULL DEFAULT 2.5,
    interval_days REAL NOT NULL DEFAULT 0,
    due_at        TEXT,
    reps          INTEGER NOT NULL DEFAULT 0,
    lapses        INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX lines_repertoire ON lines (repertoire_id);

  CREATE TABLE attempts (
    id       INTEGER PRIMARY KEY,
    line_id  INTEGER NOT NULL REFERENCES lines (id) ON DELETE CASCADE,
    at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    mistakes INTEGER NOT NULL,
    result   TEXT NOT NULL
  );
  CREATE INDEX attempts_line ON attempts (line_id);

  CREATE TABLE games (
    id          INTEGER PRIMARY KEY,
    at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    pgn         TEXT NOT NULL,
    bot_elo     INTEGER,
    review_json TEXT
  );

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `
]

/** Runs the migrations this database hasn't seen yet. Returns the schema version. */
export function migrate(db: Database.Database): number {
  const current = db.pragma('user_version', { simple: true }) as number
  if (current > MIGRATIONS.length) {
    throw new Error(
      `The database is from a newer version of the app (schema ${current}, this app knows ${MIGRATIONS.length})`
    )
  }
  for (let version = current; version < MIGRATIONS.length; version++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[version])
      db.pragma(`user_version = ${version + 1}`)
    })()
  }
  return MIGRATIONS.length
}
