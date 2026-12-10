import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import type { DbStatus } from '../shared/ipc'

export type { DbStatus }

// Task 4 spike: prove better-sqlite3 loads in dev and in packaged builds on every OS.
// The real schema and migrations come in task 10.

export function openDatabase(): DbStatus {
  const path = join(app.getPath('userData'), 'trainer.db')
  try {
    const db = new Database(path)
    db.pragma('journal_mode = WAL')
    db.exec(`CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`)
    db.prepare(
      `INSERT INTO app_meta (key, value) VALUES ('launches', '1')
       ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1`
    ).run()
    const row = db.prepare(`SELECT value FROM app_meta WHERE key = 'launches'`).get() as {
      value: string
    }
    const { version } = db.prepare('SELECT sqlite_version() AS version').get() as {
      version: string
    }
    db.close()
    return { ok: true, path, sqliteVersion: version, launches: Number(row.value) }
  } catch (e) {
    return { ok: false, path, error: e instanceof Error ? e.message : String(e) }
  }
}
