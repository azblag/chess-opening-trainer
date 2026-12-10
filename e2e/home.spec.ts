import { Chess } from 'chess.js'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, openDrill, playedMoves, playToEnd, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])
const allLines = curatedOpenings.reduce((n, o) => n + o.lines.length, 0)
// Start drill opens the opening with the most new lines (the first, on a tie).
const first = [...curatedOpenings].sort((a, b) => b.lines.length - a.lines.length)[0]

test('the main flow: home, settings, drill, spar, review, and back home updated', async ({
  page,
  pageErrors
}) => {
  // Launch lands on home; the fixture went on to the drill, so come back.
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  const lede = page.locator('.home__lede')
  await expect(lede).toHaveText(
    `Nothing due today. ${allLines} new lines to learn. Start with ${first.name}.`
  )
  await expect(page.getByRole('region', { name: 'As White' }).getByRole('button')).toHaveCount(
    curatedOpenings.filter((o) => o.color === 'white').length
  )
  await expect(page.getByRole('region', { name: 'As Black' }).getByRole('button')).toHaveCount(
    curatedOpenings.filter((o) => o.color === 'black').length
  )
  const row = page.getByRole('button', { name: 'Drill Italian Game', exact: true })
  await expect(row).toContainText('new')
  await expect(row).toContainText('–')

  // Settings save as they change.
  const settings = page.getByRole('region', { name: 'Settings' })
  await settings.getByLabel('Spar length').fill('1')
  await expect(settings.locator('output[for="setting-spar"]')).toHaveText('1 move')

  // Drill the line, spar one move, and see the review.
  await expect(page.getByRole('button', { name: 'Start drill' })).toBeVisible()
  await row.click()
  await page.locator('cg-board piece').first().waitFor()
  await playToEnd(page, italian)
  await page.getByRole('button', { name: 'Spar 1 move' }).click()
  await expect(page.locator('.panel__status')).toHaveText('Your move as White', {
    timeout: 15_000
  })
  const sans = await playedMoves(page)
  const chess = new Chess()
  for (const san of sans) chess.move(san)
  const move = chess.moves({ verbose: true }).find((m) => !m.captured && !m.promotion)!
  await clickMove(page, move.from + move.to)
  await page.getByRole('dialog').getByRole('button', { name: 'See the review' }).click()
  await expect(page.getByRole('region', { name: 'Review' })).toContainText(
    /Click one to see the better move|A clean game/,
    { timeout: 30_000 }
  )

  // Home again: the passed line is scheduled, and the accuracy counts it.
  await page.getByRole('button', { name: 'Home', exact: true }).click()
  await expect(lede).toHaveText(
    `Nothing due today. ${allLines - 1} new lines to learn. Start with ${first.name}.`
  )
  await expect(row).toContainText('3 new')
  await expect(row).toContainText('100%')
  await expect(row).toContainText('4 lines, 1 drill')

  // The setting was saved: still there after a reload.
  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Settings' }).locator('output[for="setting-spar"]')
  ).toHaveText('1 move')
  await openDrill(page)
  expect(pageErrors).toEqual([])
})
