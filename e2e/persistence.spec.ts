import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test } from '@playwright/test'
import { curatedOpenings } from '../src/core/openings'
import type { AppApi } from '../src/shared/ipc'
import { launchApp, makeDataDir, openDrill } from './fixtures'

test('repertoires load from the database, and keep loading after a restart', async () => {
  const dataDir = makeDataDir()
  const dbPath = join(dataDir, 'trainer.db')
  try {
    // First launch: the curated openings are seeded into a new database.
    let app = await launchApp(dataDir)
    let page = await app.firstWindow()
    await openDrill(page)
    await expect(page.locator('.panel__title')).toHaveText('Italian Game')
    await app.close()
    expect(existsSync(dbPath)).toBe(true)

    // Change the stored repertoire behind the app's back.
    const db = new Database(dbPath)
    const row = db.prepare('SELECT COUNT(*) AS n FROM lines').get() as { n: number }
    expect(row.n).toBe(curatedOpenings.reduce((n, o) => n + o.lines.length, 0))
    db.prepare(
      "UPDATE repertoires SET name = 'Italian Game, as stored' WHERE source = 'curated:italian-game'"
    ).run()
    db.close()

    // Second launch: the drill shows what the database holds, so it was read from there.
    app = await launchApp(dataDir)
    page = await app.firstWindow()
    await openDrill(page, 'Italian Game, as stored')
    await expect(page.locator('.panel__title')).toHaveText('Italian Game, as stored')
    await expect(page.locator('.panel__status')).toHaveText(/^Your move as White/)
    const status = await page.evaluate(() =>
      (window as unknown as { api: AppApi }).api.getDbStatus()
    )
    expect(status).toMatchObject({
      ok: true,
      schemaVersion: 1,
      repertoires: curatedOpenings.length
    })
    await app.close()
  } finally {
    rmSync(dataDir, { recursive: true, force: true })
  }
})
