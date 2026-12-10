import { parseMovetext } from '../repertoire/movetext'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import { italianGame } from './italian-game'
import type { CuratedOpening } from './types'

export type { CuratedOpening } from './types'

/** Every opening shipped with the app. */
export const curatedOpenings: readonly CuratedOpening[] = [italianGame]

/** Builds the opening's move tree. Throws if a line has an illegal move. */
export function buildOpeningTree(opening: CuratedOpening): RepertoireTree {
  const tree = new RepertoireTree(opening.color)
  for (const [i, text] of opening.lines.entries()) {
    try {
      tree.addLine(parseMovetext(text))
    } catch (e) {
      throw new Error(`${opening.name}, line ${i + 1}: ${(e as Error).message}`, { cause: e })
    }
  }
  return tree
}
