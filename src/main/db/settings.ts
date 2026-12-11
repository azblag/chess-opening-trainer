// Settings stored as key/value rows. Missing or unreadable values fall back to defaults.

import type Database from 'better-sqlite3'
import { DEFAULT_SETTINGS, parseSetting, settingError, type Settings } from '../../shared/settings'

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]

export function getSettings(db: Database.Database): Settings {
  const rows = db
    .prepare<[], { key: string; value: string }>('SELECT key, value FROM settings')
    .all()
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS }
  for (const { key, value } of rows) {
    if (!(KEYS as string[]).includes(key)) continue
    const parsed = parseSetting(key as keyof Settings, value)
    if (parsed !== undefined) settings[key] = parsed
  }
  return settings as unknown as Settings
}

/** Saves the given settings, all or nothing. Throws on an unknown key or a bad value. */
export function updateSettings(db: Database.Database, changes: Partial<Settings>): Settings {
  const entries = Object.entries(changes)
  for (const [key, value] of entries) {
    const error = settingError(key as keyof Settings, value)
    if (error) throw new Error(error)
  }
  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`
  )
  db.transaction(() => {
    for (const [key, value] of entries) upsert.run(key, String(value))
  })()
  return getSettings(db)
}
