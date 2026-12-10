import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { clickMove, expect, playedMoves, test } from './fixtures'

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
    const status = page.locator('.panel__status')

    for (let turn = 0; turn < 40; turn++) {
      await expect(status).toHaveText(/^(Your move|Line complete)/)
      if ((await status.innerText()) === 'Line complete') break

      const moves = await playedMoves(page)
      const node = tree.nodeAt(moves)
      if (!node) throw new Error(`Left the book: ${moves.join(' ')}`)
      const next = node.children[0]
      await clickMove(page, next.uci!)
      // Wait for the move to land in the list before reading the next turn.
      await expect.poll(() => playedMoves(page)).toHaveLength(moves.length + 1)
    }

    await expect(status).toHaveText('Line complete')
    await expect(page.locator('.feedback')).toHaveText('Every move from memory. Well played.')
    const line = (await playedMoves(page)).join(' ')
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
