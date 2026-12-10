import { existsSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import { clickMove, expect, playedMoves, test, openDrill } from './fixtures'

// The app opens on the Italian Game as White, whose only first move is 1. e4.

test.describe('Off-book moves', () => {
  test('a move about as good as the book move is playable, not a mistake', async ({ page }) => {
    await clickMove(page, 'd2d4')
    const feedback = page.locator('.feedback')
    await expect(feedback).toContainText('d4 is a good move, but your line is e4. Try again.', {
      timeout: 10_000
    })
    expect(await playedMoves(page)).toEqual([])

    // Still the user's turn, and the book move works.
    await clickMove(page, 'e2e4')
    await expect(feedback).toContainText('e4 is in your book')
  })

  test('a clearly worse move shows what it costs and the refutation', async ({ page }) => {
    await clickMove(page, 'g2g4')
    const feedback = page.locator('.feedback')
    await expect(feedback).toContainText('✗', { timeout: 10_000 })
    await expect(feedback).toContainText(/g4 costs \d+\.\d\d pawns? against your line\./)
    await expect(feedback).toContainText(/Black would answer \S+\. Try again\./)
  })

  test('while the engine is down, an off-book move is simply wrong', async ({ page }) => {
    // The built app's engine files, hidden so the worker can't load (restored after).
    const engineDir = resolve(__dirname, '../out/renderer/stockfish')
    const hidden = `${engineDir}-hidden`
    renameSync(engineDir, hidden)
    try {
      // Reload so the engine starts again without its files.
      await page.reload()
      await openDrill(page)
      await clickMove(page, 'd2d4')
      const feedback = page.locator('.feedback')
      await expect(feedback).toContainText('✗', { timeout: 15_000 })
      await expect(feedback).toContainText('d4 isn’t in your book. Try again.')
      // The banner says what still works, and offers a restart.
      const banner = page.getByRole('alert').filter({ hasText: 'The engine stopped.' })
      await expect(banner).toContainText('Drills still check your moves against the book')
      await expect(banner.getByRole('button', { name: 'Restart engine' })).toBeVisible()
    } finally {
      if (existsSync(hidden)) renameSync(hidden, engineDir)
    }
  })
})
