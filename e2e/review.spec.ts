import { Chess, type Move } from 'chess.js'
import type { Page } from '@playwright/test'
import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, playedMoves, playToEnd, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Plays White's worst-looking move: a quiet move that puts the biggest piece where a
 * cheaper black piece can take it. Any engine flags that as a blunder.
 */
async function hangAPiece(page: Page): Promise<void> {
  const sans = await playedMoves(page)
  const chess = new Chess()
  for (const san of sans) chess.move(san)
  const loss = (move: Move): number => {
    chess.move(move)
    const takers = chess
      .moves({ verbose: true })
      .filter((m) => m.to === move.to && m.captured && VALUE[m.piece] < VALUE[move.piece])
    chess.undo()
    return takers.length ? VALUE[move.piece] : 0
  }
  const quiet = chess.moves({ verbose: true }).filter((m) => !m.captured && !m.promotion)
  const pick = quiet.reduce((a, b) => (loss(b) > loss(a) ? b : a))
  expect(loss(pick), 'a piece to hang').toBeGreaterThanOrEqual(3)
  await clickMove(page, pick.from + pick.to, 'white')
  await expect.poll(() => playedMoves(page)).toHaveLength(sans.length + 1)
}

test('the review lists the classified moves after a spar', async ({ page, pageErrors }) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({ sparMoves: 2 })
  )
  await page.reload()
  await page.locator('cg-board piece').first().waitFor()

  await playToEnd(page, italian)
  await page.getByRole('button', { name: 'Spar 2 moves' }).click()
  const status = page.locator('.panel__status')
  for (let move = 0; move < 2; move++) {
    await expect(status).toHaveText('Your move as White', { timeout: 15_000 })
    await hangAPiece(page)
  }

  await page.getByRole('dialog').getByRole('button', { name: 'See the review' }).click()
  const review = page.getByRole('region', { name: 'Review' })
  await expect(review).toContainText(/blunder/, { timeout: 30_000 })
  await expect(review).toContainText('Click one to see the better move.')

  // The blunder is marked in the move list too.
  await expect(page.locator('.moves__mark--blunder').first()).toHaveText('??')

  // Clicking it shows the position before it, with your move and the better one.
  const row = review.locator('.review__row--blunder').first()
  await expect(row).toContainText('Better was')
  const finalFen = await page.locator('cg-board').innerHTML()
  await row.click()
  await expect(row).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('svg.cg-shapes line')).toHaveCount(2)
  await expect.poll(() => page.locator('cg-board').innerHTML()).not.toBe(finalFen)
  await page.keyboard.press('Escape')
  await expect(page.locator('svg.cg-shapes line')).toHaveCount(0)

  // The game and its review are saved.
  await expect
    .poll(async () => {
      const games = await page.evaluate(() =>
        (window as unknown as { api: AppApi }).api.listGames()
      )
      return games.map((g) => ({
        spar: g.pgn.includes('[Event "Spar"]'),
        reviewedBlunder: !!g.review?.some((m) => m.kind === 'blunder')
      }))
    })
    .toEqual([{ spar: true, reviewedBlunder: true }])
  expect(pageErrors).toEqual([])
})
