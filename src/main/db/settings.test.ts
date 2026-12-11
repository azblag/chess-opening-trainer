import Database from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { migrate } from './schema'
import { getSettings, updateSettings } from './settings'

let db: Database.Database
beforeEach(() => {
  db = new Database(':memory:')
  migrate(db)
})
afterEach(() => db.close())

describe('settings', () => {
  it('starts with the defaults', () => {
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS)
  })

  it('saves changes and keeps them', () => {
    expect(updateSettings(db, { offBookThresholdPawns: 0.5 })).toEqual({
      ...DEFAULT_SETTINGS,
      offBookThresholdPawns: 0.5
    })
    updateSettings(db, { botElo: 1800 })
    expect(getSettings(db)).toMatchObject({ offBookThresholdPawns: 0.5, botElo: 1800 })
  })

  it('rejects out-of-range values and unknown keys, saving nothing', () => {
    expect(() => updateSettings(db, { offBookThresholdPawns: 0.4, botElo: 9000 })).toThrow(
      /between 800 and 2500/
    )
    expect(() => updateSettings(db, { nope: 1 } as never)).toThrow(/Unknown setting/)
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps on/off settings', () => {
    expect(updateSettings(db, { showBestMove: true }).showBestMove).toBe(true)
    expect(getSettings(db).showBestMove).toBe(true)
    expect(() => updateSettings(db, { showBestMove: 1 } as never)).toThrow(/true or false/)
    expect(() => updateSettings(db, { botElo: true } as never)).toThrow(/must be a number/)
  })

  it('ignores a corrupted stored value', () => {
    db.prepare("INSERT INTO settings (key, value) VALUES ('showBestMove', 'yes')").run()
    expect(getSettings(db).showBestMove).toBe(false)
    db.prepare("INSERT INTO settings (key, value) VALUES ('sparMoves', 'lots')").run()
    expect(getSettings(db).sparMoves).toBe(DEFAULT_SETTINGS.sparMoves)
  })
})
