import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, playToEnd, test } from './fixtures'

const tree = buildOpeningTree(curatedOpenings[0])

test('a missed line comes back on the next drill, and a passed one makes way', async ({
  page,
  pageErrors
}) => {
  const feedback = page.locator('.feedback')
  const drillAgain = page.getByRole('button', { name: 'Drill again' })

  // Drill 1: one wrong move, so the line fails.
  await clickMove(page, 'g2g4')
  await expect(feedback).toContainText('✗')
  const missed = await playToEnd(page, tree)
  await expect(feedback).toContainText('Finished with 1 mistake.')
  await expect(feedback).toContainText('This line comes back on your next drill.')

  // Drill 2: the bot steers back into the missed line. Played cleanly, it passes.
  await drillAgain.click()
  expect(await playToEnd(page, tree)).toBe(missed)
  await expect(feedback).toContainText('Next review in 1 day.')

  // Drill 3: that line is no longer due, so the bot picks a new one.
  await drillAgain.click()
  expect(await playToEnd(page, tree)).not.toBe(missed)
  expect(pageErrors).toEqual([])
})
