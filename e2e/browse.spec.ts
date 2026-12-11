import { clickMove, expect, playedMoves, test } from './fixtures'

test('←/→, Home and End step through the moves without changing the game', async ({
  page,
  pageErrors
}) => {
  await clickMove(page, 'e2e4')
  // Wait for the bot's reply.
  await expect.poll(() => playedMoves(page)).toHaveLength(2)
  const [, reply] = await playedMoves(page)
  const shown = page.locator('.moves__san--latest')
  const note = page.locator('.moves__browse')
  await expect(shown).toHaveText(reply)
  await expect(note).toHaveCount(0)

  await page.keyboard.press('ArrowLeft')
  await expect(shown).toHaveText('e4')
  await expect(note).toHaveText('Showing an earlier position. Press → or End to return.')

  await page.keyboard.press('Home')
  await expect(shown).toHaveCount(0)
  await expect(note).toContainText('Showing the start position.')

  // No moves while looking back: the board is read-only.
  await clickMove(page, 'd2d4')
  expect(await playedMoves(page)).toHaveLength(2)

  await page.keyboard.press('ArrowRight')
  await expect(shown).toHaveText('e4')
  await page.keyboard.press('End')
  await expect(shown).toHaveText(reply)
  await expect(note).toHaveCount(0)

  // Clicking a move shows the position after it.
  await page.locator('button.moves__san', { hasText: /^e4$/ }).click()
  await expect(shown).toHaveText('e4')
  await page.keyboard.press('ArrowRight')
  await expect(note).toHaveCount(0)

  // Back at the live position, the drill carries on.
  await clickMove(page, 'g1f3')
  await expect.poll(() => playedMoves(page)).toHaveLength(4)
  expect(pageErrors).toEqual([])
})

test('free play browses too, and the arrows leave sliders alone', async ({ page }) => {
  await page.getByRole('button', { name: 'Free play' }).click()
  await clickMove(page, 'e2e4')
  await expect.poll(() => playedMoves(page)).toEqual(['e4'])
  await clickMove(page, 'e7e5')
  // The move must be in the list first, or ← steps back from e4 instead.
  await expect.poll(() => playedMoves(page)).toEqual(['e4', 'e5'])
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.moves__san--latest')).toHaveText('e4')
  await page.keyboard.press('End')

  // On home, an arrow key moves the focused slider, not the (absent) move list.
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  const spar = page.getByLabel('Spar length')
  await spar.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('output[for="setting-spar"]')).toHaveText('11 moves')
})
