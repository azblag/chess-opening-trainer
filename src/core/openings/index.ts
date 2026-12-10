import { parseMovetext } from '../repertoire/movetext'
import { RepertoireTree } from '../repertoire/RepertoireTree'
import { caroKann } from './caro-kann'
import { englishOpening } from './english-opening'
import { frenchDefence } from './french-defence'
import { italianGame } from './italian-game'
import { kingsIndian } from './kings-indian'
import { londonSystem } from './london-system'
import { queensGambit } from './queens-gambit'
import { queensGambitDeclined } from './queens-gambit-declined'
import { ruyLopez } from './ruy-lopez'
import { sicilianDefence } from './sicilian-defence'
import { slavDefence } from './slav-defence'
import type { CuratedOpening } from './types'

export type { CuratedOpening } from './types'

/** Every opening shipped with the app. */
export const curatedOpenings: readonly CuratedOpening[] = [
  // White
  italianGame,
  ruyLopez,
  queensGambit,
  londonSystem,
  englishOpening,
  // Black against 1. e4
  sicilianDefence,
  caroKann,
  frenchDefence,
  // Black against 1. d4
  queensGambitDeclined,
  slavDefence,
  kingsIndian
]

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
