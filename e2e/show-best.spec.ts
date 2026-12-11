import type { Locator, Page } from '@playwright/test'
import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, hangAPiece, openDrill, playToEnd, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])
const first = italian.root.children[0]
const arrows = (page: Page): Locator => page.locator('svg.cg-shapes line')

async function turnOn(page: Page, sparMoves = 12): Promise<void> {
  await page.evaluate(
    (n) =>
      (window as unknown as { api: AppApi }).api.updateSettings({
        showBestMove: true,
        sparMoves: n
      }),
    sparMoves
  )
  await page.reload()
  await openDrill(page)
}

test('with "Show my best move" off, a wrong move shows no arrows', async ({ page }) => {
  await clickMove(page, 'g2g4')
  await expect(page.locator('.feedback')).toContainText('✗')
  await expect(page.locator('.feedback')).not.toContainText('Your book move')
  await expect(arrows(page)).toHaveCount(0)
})

test('with it on, a wrong drill move shows the book move', async ({ page, pageErrors }) => {
  await turnOn(page)
  await clickMove(page, 'g2g4')
  const feedback = page.locator('.feedback')
  await expect(feedback).toContainText('✗')
  await expect(feedback).toContainText(`Your book move is ${first.san}`)
  await expect(arrows(page)).not.toHaveCount(0)

  // Playing it clears the arrows.
  await clickMove(page, first.uci!)
  await expect(feedback).toContainText('✓')
  await expect(arrows(page)).toHaveCount(0)
  expect(pageErrors).toEqual([])
})

test('with it on, a costly spar move names the better one', async ({ page, pageErrors }) => {
  await turnOn(page, 3)
  await playToEnd(page, italian)
  await page.getByRole('button', { name: 'Spar 3 moves' }).click()
  await expect(page.locator('.panel__status')).toHaveText('Your move as White', {
    timeout: 15_000
  })
  await hangAPiece(page)

  const coach = page.locator('.coach')
  await expect(coach).toContainText('Better was', { timeout: 15_000 })
  await coach.getByRole('button', { name: 'Show me' }).click()
  await expect(arrows(page)).toHaveCount(2)
  await coach.getByRole('button', { name: 'Back to the game' }).click()
  await expect(arrows(page)).toHaveCount(0)
  expect(pageErrors).toEqual([])
})
