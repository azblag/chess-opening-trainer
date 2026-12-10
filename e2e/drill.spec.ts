import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, playToEnd, playedMoves, test } from './fixtures'

// The app opens on a drill of the first curated opening.
const opening = curatedOpenings[0]
const tree = buildOpeningTree(opening)

test.describe('Drill', () => {
  test('opens on a drill and ticks the first book move', async ({ page, pageErrors }) => {
    await expect(page.locator('.panel__title')).toHaveText(opening.name)
    await expect(page.locator('.panel__status')).toHaveText(/^Your move as White/)

    const first = tree.root.children[0]
    await clickMove(page, first.uci!)

    await expect(page.locator('.feedback')).toContainText('✓')
    await expect(page.locator('.feedback')).toContainText(`${first.san} is in your book`)
    expect(pageErrors).toEqual([])
  })

  test('rejects a move outside the book, then accepts the book move', async ({ page }) => {
    await clickMove(page, 'a2a3')
    await expect(page.locator('.feedback')).toContainText('✗')
    await expect(page.locator('.feedback')).toContainText('a3 isn’t in your book')
    expect(await playedMoves(page)).toEqual([])

    // The board must still take moves after a rejection (a past bug froze it).
    const first = tree.root.children[0]
    await clickMove(page, first.uci!)
    await expect(page.locator('.feedback')).toContainText('✓')
    expect(await playedMoves(page)).toEqual([first.san])
  })

  test('plays a whole line to the end, whichever replies the bot picks', async ({
    page,
    pageErrors
  }) => {
    const line = await playToEnd(page, tree)
    await expect(page.locator('.feedback')).toContainText('Every move from memory. Well played.')
    await expect(page.locator('.feedback')).toContainText('Next review in 1 day.')
    expect(tree.lines().map((l) => l.key)).toContain(line)
    await expect(page.getByRole('button', { name: 'Drill again' })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('a hint names the book move and draws it as an arrow', async ({ page }) => {
    await page.getByRole('button', { name: 'Show move' }).click()
    await expect(page.locator('.feedback')).toContainText(
      `Your book move is ${tree.root.children[0].san}`
    )
    await expect(page.locator('cg-container svg.cg-shapes g')).not.toHaveCount(0)
  })
})
