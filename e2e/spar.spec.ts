import { existsSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import { Chess } from 'chess.js'
import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import type { Page } from '@playwright/test'
import { clickMove, expect, playedMoves, playToEnd, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])

/** Plays any legal move for White (preferring a quiet one) and waits for it to land. */
async function playAnyMove(page: Page): Promise<void> {
  const sans = await playedMoves(page)
  const chess = new Chess()
  for (const san of sans) chess.move(san)
  const legal = chess.moves({ verbose: true }).filter((m) => !m.promotion)
  const pick = legal.find((m) => !m.captured) ?? legal[0]
  await clickMove(page, pick.from + pick.to, 'white')
  await expect.poll(() => playedMoves(page)).toHaveLength(sans.length + 1)
}

test('a finished line flows into a spar that stops after the set number of moves', async ({
  page,
  pageErrors
}) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({ sparMoves: 2 })
  )
  await page.reload()
  await page.locator('cg-board piece').first().waitFor()

  const book = await playToEnd(page, italian)
  const start = page.getByRole('button', { name: 'Spar 2 moves' })
  await expect(start).toBeFocused()
  await start.click()

  const status = page.locator('.panel__status')
  const feedback = page.locator('.feedback')
  for (let move = 0; move < 2; move++) {
    // Wait for the bot (Black) to answer, then play any legal move.
    await expect(status).toHaveText('Your move as White', { timeout: 15_000 })
    await expect(feedback).toHaveText(`${2 - move} ${move === 0 ? 'moves' : 'move'} left`)
    await playAnyMove(page)
  }

  await expect(status).toHaveText('Spar over')
  await expect(feedback).toHaveText('That’s all your moves for this spar.')
  const moves = await playedMoves(page)
  // The book line, then your two moves, with the bot's replies (it may move first).
  expect(moves.join(' ').startsWith(book)).toBe(true)
  expect(moves.length - book.split(' ').length).toBeGreaterThanOrEqual(3)
  expect(moves.length - book.split(' ').length).toBeLessThanOrEqual(4)

  // The popup offers to play on; choosing it lifts the limit.
  const popup = page.getByRole('dialog', { name: 'That was your 2 moves' })
  const playOn = popup.getByRole('button', { name: 'Play to the end' })
  await expect(playOn).toBeFocused()
  await playOn.click()
  await expect(popup).toHaveCount(0)
  await expect(status).toHaveText('Your move as White', { timeout: 15_000 })
  await expect(feedback).toHaveText('Playing to the end')
  await playAnyMove(page)
  await expect(status).toHaveText('Your move as White', { timeout: 15_000 })

  await page.getByRole('button', { name: 'End spar' }).click()
  await expect(feedback).toHaveText('You ended the spar.')
  await page.getByRole('button', { name: 'Back to drill' }).click()
  await expect(status).toHaveText('Your move as White')
  expect(pageErrors).toEqual([])
})

test('closing the popup leaves the spar over, with the choice still in the panel', async ({
  page
}) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({ sparMoves: 1 })
  )
  await page.reload()
  await page.locator('cg-board piece').first().waitFor()
  await playToEnd(page, italian)
  await page.getByRole('button', { name: 'Spar 1 move' }).click()
  await expect(page.locator('.panel__status')).toHaveText('Your move as White', {
    timeout: 15_000
  })
  await playAnyMove(page)

  const popup = page.getByRole('dialog')
  await expect(popup).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(popup).toHaveCount(0)
  await expect(page.locator('.panel__status')).toHaveText('Spar over')
  await page.locator('.panel__controls').getByRole('button', { name: 'Play to the end' }).click()
  await expect(page.locator('.feedback')).toHaveText('Playing to the end')
})

test('the best move is drawn as an arrow on request', async ({ page }) => {
  await playToEnd(page, italian)
  await page.getByRole('button', { name: /^Spar \d+ moves$/ }).click()
  await expect(page.locator('.panel__status')).toHaveText('Your move as White', {
    timeout: 15_000
  })
  await page.getByRole('button', { name: 'Show best move' }).click()
  await expect(page.locator('svg.cg-shapes line').first()).toBeAttached({
    timeout: 10_000
  })
})

test('with the engine down, sparring is off', async ({ page }) => {
  // The built app's engine files, hidden so the worker can't load (restored after).
  const engineDir = resolve(__dirname, '../out/renderer/stockfish')
  const hidden = `${engineDir}-hidden`
  renameSync(engineDir, hidden)
  try {
    await page.reload()
    await page.locator('cg-board piece').first().waitFor()
    await playToEnd(page, italian)
    await expect(page.locator('.spar-prompt')).toContainText(
      'The engine isn’t running, so sparring is off.',
      { timeout: 15_000 }
    )
    await expect(page.getByRole('button', { name: /^Spar/ })).toHaveCount(0)
  } finally {
    if (existsSync(hidden)) renameSync(hidden, engineDir)
  }
})
