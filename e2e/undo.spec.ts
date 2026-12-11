import { Chess } from 'chess.js'
import type { Page } from '@playwright/test'
import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, openDrill, playedMoves, playToEnd, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])

/** A legal quiet move for White in the game so far, other than `not`. */
async function quietMove(page: Page, not?: string): Promise<{ uci: string; san: string }> {
  const chess = new Chess()
  for (const san of await playedMoves(page)) chess.move(san)
  const move = chess
    .moves({ verbose: true })
    .find((m) => !m.captured && !m.promotion && m.san !== not && !m.san.includes('+'))!
  return { uci: move.from + move.to, san: move.san }
}

test('undo in a drill takes back a move pair and keeps the mistake', async ({
  page,
  pageErrors
}) => {
  const first = italian.root.children[0]
  await clickMove(page, first.uci!)
  await expect.poll(() => playedMoves(page)).toHaveLength(2)

  // A wrong move: rejected, and counted.
  await clickMove(page, 'g2g4')
  await expect(page.locator('.feedback')).toContainText('✗')

  await page.keyboard.press('Control+z')
  await expect.poll(() => playedMoves(page)).toEqual([])
  await expect(page.getByRole('button', { name: 'Undo move' })).toBeDisabled()

  await playToEnd(page, italian)
  await expect(page.locator('.feedback')).toContainText('Finished with 1 mistake.')
  expect(pageErrors).toEqual([])
})

test('undo in a spar leaves the taken-back move out of the saved game', async ({ page }) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({ sparMoves: 2 })
  )
  await page.reload()
  await openDrill(page)
  await playToEnd(page, italian)
  await page.getByRole('button', { name: 'Spar 2 moves' }).click()
  const status = page.locator('.panel__status')

  // The line ends on White's move, so the bot answers first.
  await expect(status).toHaveText('Your move as White', { timeout: 15_000 })
  const start = await playedMoves(page)
  const takenBack = await quietMove(page)
  await clickMove(page, takenBack.uci)
  await expect.poll(() => playedMoves(page), { timeout: 15_000 }).toHaveLength(start.length + 2)

  await page.getByRole('button', { name: 'Undo move' }).click()
  await expect.poll(() => playedMoves(page)).toEqual(start)
  await expect(page.locator('.spar__left')).toHaveText('2 moves left')

  const played: string[] = []
  for (let move = 0; move < 2; move++) {
    await expect(status).toHaveText('Your move as White', { timeout: 15_000 })
    const next = await quietMove(page, takenBack.san)
    played.push(next.san)
    const before = (await playedMoves(page)).length
    await clickMove(page, next.uci)
    await expect.poll(() => playedMoves(page)).toHaveLength(before + 1)
  }
  await page.getByRole('dialog').getByRole('button', { name: 'See the review' }).click()

  await expect
    .poll(async () => {
      const games = await page.evaluate(() =>
        (window as unknown as { api: AppApi }).api.listGames()
      )
      if (games.length !== 1) return null
      const chess = new Chess()
      chess.loadPgn(games[0].pgn)
      return chess.history()[start.length]
    })
    .toBe(played[0])
})
