// Opens the app's database: migrates it and syncs the curated openings.

import Database from 'better-sqlite3'
import { curatedOpenings } from '../../core/openings'
import type { DbStatus } from '../../shared/ipc'
import { syncCuratedOpenings } from './repertoires'
import { migrate } from './schema'

export interface OpenedDatabase {
  db: Database.Database | null
  status: DbStatus
}

/** Never throws: a failure is reported in `status` so the app can still start. */
export function openDatabase(path: string): OpenedDatabase {
  let db: Database.Database | null = null
  try {
    db = new Database(path)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    const schemaVersion = migrate(db)
    syncCuratedOpenings(db, curatedOpenings)
    const { version } = db.prepare('SELECT sqlite_version() AS version').get() as {
      version: string
    }
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM repertoires').get() as {
      count: number
    }
    return {
      db,
      status: { ok: true, path, sqliteVersion: version, schemaVersion, repertoires: count }
    }
  } catch (e) {
    db?.close()
    return {
      db: null,
      status: { ok: false, path, error: e instanceof Error ? e.message : String(e) }
    }
  }
}
