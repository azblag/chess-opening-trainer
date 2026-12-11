import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { expect, hangAPiece, playToEnd, test, openDrill } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])

test('the review lists the classified moves after a spar', async ({ page, pageErrors }) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({ sparMoves: 2 })
  )
  await page.reload()
  await openDrill(page)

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
