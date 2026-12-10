import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import { moveLabel } from '../src/core/repertoire/RepertoireTree'
import { clickMove, expect, playToEnd, playedMoves, test } from './fixtures'

const tree = buildOpeningTree(curatedOpenings[0])

test.describe('Book notes', () => {
  test('a note appears under its move as soon as the move is played', async ({ page }) => {
    const notes = page.locator('.moves__note')
    await clickMove(page, 'e2e4')
    await expect.poll(() => playedMoves(page)).toEqual(['e4', 'e5'])
    await expect(notes).toHaveCount(0) // 1. e4 e5 have no notes in this opening

    await clickMove(page, 'g1f3')
    const nf3 = tree.nodeAt(['e4', 'e5', 'Nf3'])!
    await expect(notes.first()).toHaveText(`2. Nf3 ${nf3.annotation}`)
    await expect(notes.first()).toHaveClass(/moves__note--latest/)
  })

  test('a finished line shows every note along its path, in order', async ({ page }) => {
    const line = await playToEnd(page, tree)
    const path = tree.path(tree.nodeAt(line.split(' '))!)
    const expected = path
      .filter((n) => n.annotation)
      .map((n) => `${moveLabel(n.ply, n.san!)} ${n.annotation}`)
    expect(expected.length).toBeGreaterThan(2)
    await expect(page.locator('.moves__note')).toHaveText(expected)
    // Only the newest note is highlighted.
    await expect(page.locator('.moves__note--latest')).toHaveCount(1)
    await expect(page.locator('.moves__note').last()).toHaveClass(/moves__note--latest/)
  })
})
