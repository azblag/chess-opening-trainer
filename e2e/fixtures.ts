import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  _electron as electron,
  expect,
  test as base,
  type ElectronApplication,
  type Page
} from '@playwright/test'
import { Chess, type Move } from 'chess.js'
import type { Color } from '../src/core/game'
import type { RepertoireTree } from '../src/core/repertoire/RepertoireTree'

const projectRoot = resolve(__dirname, '..')

export interface AppFixtures {
  app: ElectronApplication
  page: Page
  /** Console errors and uncaught exceptions seen in the window. */
  pageErrors: string[]
}

/** A new, empty data folder for one test. */
export function makeDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'chess-trainer-e2e-'))
}

/** Launches the built app with its data (the database) in `dataDir`. */
export function launchApp(dataDir: string): Promise<ElectronApplication> {
  return electron.launch({
    args: [
      projectRoot,
      `--user-data-dir=${dataDir}`,
      // Ubuntu CI runners can't start Chromium's sandbox for an unpackaged Electron.
      ...(process.env.CI && process.platform === 'linux' ? ['--no-sandbox'] : [])
    ],
    cwd: projectRoot
  })
}

/** Launches the built app with a fresh data folder, so tests never share a database. */
export const test = base.extend<AppFixtures>({
  app: async ({}, use) => {
    const dataDir = makeDataDir()
    const app = await launchApp(dataDir)
    await use(app)
    await app.close()
    rmSync(dataDir, { recursive: true, force: true })
  },
  pageErrors: async ({}, use) => {
    await use([])
  },
  page: async ({ app, pageErrors }, use) => {
    const page = await app.firstWindow()
    page.on('console', (m) => {
      if (m.type() === 'error') pageErrors.push(m.text())
    })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await openDrill(page)
    await use(page)
  }
})

export { expect }

/** From the home screen, opens a repertoire in the drill and waits for the board. */
export async function openDrill(page: Page, name = 'Italian Game'): Promise<void> {
  await page.getByRole('button', { name: `Drill ${name}`, exact: true }).click()
  await page.locator('cg-board piece').first().waitFor()
}

/** Clicks a piece and then its target square, like a user would. */
export async function clickMove(
  page: Page,
  uci: string,
  orientation: Color = 'white'
): Promise<void> {
  const box = await page.locator('cg-board').boundingBox()
  if (!box) throw new Error('The board is not on screen')
  const size = box.width / 8
  const point = (square: string): { x: number; y: number } => {
    const file = square.charCodeAt(0) - 97
    const rank = Number(square[1]) - 1
    const col = orientation === 'white' ? file : 7 - file
    const row = orientation === 'white' ? 7 - rank : rank
    return { x: box.x + (col + 0.5) * size, y: box.y + (row + 0.5) * size }
  }
  const from = point(uci.slice(0, 2))
  const to = point(uci.slice(2, 4))
  await page.mouse.click(from.x, from.y)
  await page.mouse.click(to.x, to.y)
}

/** The moves in the panel's move list, in SAN. */
export async function playedMoves(page: Page): Promise<string[]> {
  const cells = await page.locator('.moves__san').allInnerTexts()
  return cells.map((s) => s.trim()).filter(Boolean)
}

/**
 * Plays the user's side until the line ends, answering each bot reply from the tree
 * (always its first book move). Returns the finished line in SAN.
 */
export async function playToEnd(page: Page, tree: RepertoireTree): Promise<string> {
  const status = page.locator('.panel__status')
  for (let turn = 0; turn < 40; turn++) {
    await expect(status).toHaveText(/^(Your move|Line complete)/)
    if ((await status.innerText()) === 'Line complete') break
    const moves = await playedMoves(page)
    const node = tree.nodeAt(moves)
    if (!node) throw new Error(`Left the book: ${moves.join(' ')}`)
    await clickMove(page, node.children[0].uci!, tree.color)
    // Wait for the move to land in the list before reading the next turn.
    await expect.poll(() => playedMoves(page)).toHaveLength(moves.length + 1)
  }
  await expect(status).toHaveText('Line complete')
  return (await playedMoves(page)).join(' ')
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Plays White's worst-looking move: a quiet move that puts the biggest piece where a
 * cheaper black piece can take it. Any engine flags that as a blunder.
 */
export async function hangAPiece(page: Page): Promise<void> {
  const sans = await playedMoves(page)
  const chess = new Chess()
  for (const san of sans) chess.move(san)
  const loss = (move: Move): number => {
    chess.move(move)
    const takers = chess
      .moves({ verbose: true })
      .filter((m) => m.to === move.to && m.captured && VALUE[m.piece] < VALUE[move.piece])
    chess.undo()
    return takers.length ? VALUE[move.piece] : 0
  }
  const quiet = chess.moves({ verbose: true }).filter((m) => !m.captured && !m.promotion)
  const pick = quiet.reduce((a, b) => (loss(b) > loss(a) ? b : a))
  expect(loss(pick), 'a piece to hang').toBeGreaterThanOrEqual(3)
  await clickMove(page, pick.from + pick.to, 'white')
  await expect.poll(() => playedMoves(page)).toHaveLength(sans.length + 1)
}
