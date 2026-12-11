import { Chess } from 'chess.js'
import type { AppApi } from '../src/shared/ipc'
import { buildOpeningTree, curatedOpenings } from '../src/core/openings'
import type { RepertoireNode } from '../src/core/repertoire/RepertoireTree'
import { clickMove, expect, openDrill, playedMoves, test } from './fixtures'

const italian = buildOpeningTree(curatedOpenings[0])

/** The first position with the bot to move and more than one book reply. */
function firstBranch(): RepertoireNode {
  const queue = [italian.root]
  while (queue.length) {
    const node = queue.shift()!
    if (!italian.isUserToMove(node) && node.children.length > 1) return node
    queue.push(...node.children)
  }
  throw new Error('No branch for the bot in the Italian')
}

test('choosing a book reply follows that branch', async ({ page, pageErrors }) => {
  await page.getByRole('switch', { name: /You choose Black’s replies/ }).check()
  const branch = firstBranch()
  for (const node of italian.path(branch)) {
    if (italian.isUserToMove(node.parent!)) await clickMove(page, node.uci!)
    else {
      await page
        .getByRole('region', { name: 'Choose the reply' })
        .getByRole('button', {
          name: node.san!,
          exact: true
        })
        .click()
    }
    await expect.poll(() => playedMoves(page)).toHaveLength(italian.path(node).length)
  }

  await expect(page.locator('.panel__status')).toHaveText('Choose Black’s reply')
  const picker = page.getByRole('region', { name: 'Choose the reply' })
  const other = branch.children[branch.children.length - 1]
  await picker
    .getByRole('button', { name: new RegExp(`^${other.san}`) })
    .first()
    .click()
  await expect.poll(async () => (await playedMoves(page)).at(-1)).toBe(other.san)
  await expect(page.locator('.panel__status')).toHaveText(/^Your move as White/)
  expect(pageErrors).toEqual([])
})

test('choosing an engine reply starts a coached spar that ends with a verdict', async ({
  page,
  pageErrors
}) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({
      chooseReplies: true,
      sparMoves: 1
    })
  )
  await page.reload()
  await openDrill(page)

  await clickMove(page, italian.root.children[0].uci!)
  const picker = page.getByRole('region', { name: 'Choose the reply' })
  const engineMoves = picker.locator('.replies__list').nth(1).getByRole('button')
  await expect(engineMoves.first()).toBeVisible({ timeout: 15_000 })
  const reply = (await engineMoves.first().locator('.replies__san').innerText()).trim()
  await engineMoves.first().click()

  await expect(page.locator('.panel__lede')).toContainText(`${reply} is outside your book`)
  await expect(page.getByRole('button', { name: 'Show me how to punish it' })).toBeVisible()

  // Any legal move: the spar is one move long.
  const chess = new Chess()
  for (const san of await playedMoves(page)) chess.move(san)
  const move = chess.moves({ verbose: true })[0]
  await clickMove(page, move.from + move.to)

  await page.getByRole('dialog').getByRole('button', { name: 'See the review' }).click()
  await expect(page.locator('.verdict')).toContainText(
    /^(You kept the edge|The advantage slipped) \([+−]?\d\.\d\d\)\. It was [+−]?\d\.\d\d right after /,
    { timeout: 15_000 }
  )
  expect(pageErrors).toEqual([])
})

test('a known trap leads into a coached spar, with how to punish it', async ({
  page,
  pageErrors
}) => {
  await page.evaluate(() =>
    (window as unknown as { api: AppApi }).api.updateSettings({
      chooseReplies: true,
      sparMoves: 1
    })
  )
  await page.reload()
  await openDrill(page)
  const picker = page.getByRole('region', { name: 'Choose the reply' })

  await clickMove(page, 'e2e4')
  await picker.getByRole('button', { name: 'e5', exact: true }).click()
  await clickMove(page, 'g1f3')
  await expect.poll(() => playedMoves(page)).toEqual(['e4', 'e5', 'Nf3'])
  await picker.getByRole('button', { name: /^f6 Damiano Defence/ }).click()

  await expect(page.locator('.panel__lede')).toContainText(
    'f6 (Damiano Defence) is outside your book'
  )
  await expect(page.locator('.trap-note')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show me how to punish it' }).click()
  await expect(page.locator('.trap-note')).toContainText('3. Nxe5!')

  await clickMove(page, 'f3e5')
  await page.getByRole('dialog').getByRole('button', { name: 'See the review' }).click()
  await expect(page.locator('.verdict')).toContainText(/You kept the edge|The advantage slipped/, {
    timeout: 15_000
  })
  expect(pageErrors).toEqual([])
})
