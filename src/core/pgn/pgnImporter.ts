// Turns a PGN file into repertoire moves: every game and variation becomes a line in a
// RepertoireTree. Moves already in the tree are shared, not duplicated. A line stops at
// its first illegal move, keeping what came before it.

import { Chess, DEFAULT_POSITION } from 'chess.js'
import type { Color } from '../game'
import { moveLabel, RepertoireTree, type RepertoireNode } from '../repertoire/RepertoireTree'
import { parsePgn, type PgnGame, type PgnMove } from './pgnParser'

export interface ImportProblem {
  /** "Game 3" or "Game 3 (Carlsen – Nepomniachtchi)". */
  game: string
  /** What happened, e.g. "Truncated at 14... Qxe7: not a legal move there". */
  message: string
}

export interface PgnImportReport {
  /** Games found in the file. */
  games: number
  /** Games that added at least one move to the tree (new or already there). */
  imported: number
  /** Moves added to the tree. */
  newMoves: number
  /** Moves the tree already had: earlier in the file, or in the repertoire before. */
  mergedMoves: number
  /** Lines cut short at an illegal move. */
  truncated: ImportProblem[]
  /** Games left out entirely, with why. */
  skipped: ImportProblem[]
  /** Read past, but worth knowing (unclosed comments and the like). */
  warnings: ImportProblem[]
  /** Set when nothing could be imported at all. */
  failure?: string
}

/** The most text accepted, to keep a stray huge file from freezing the app. */
export const MAX_PGN_BYTES = 5 * 1024 * 1024

function gameName(game: PgnGame, index: number): string {
  const { White: white, Black: black, Event: event } = game.headers
  const known = (v: string | undefined): v is string => !!v && v !== '?' && v !== '??'
  if (known(white) && known(black)) return `Game ${index + 1} (${white} – ${black})`
  if (known(event)) return `Game ${index + 1} (${event})`
  return `Game ${index + 1}`
}

/** A name for a repertoire made from this file: its first game's event, if it has one. */
export function suggestedName(text: string, fileName: string): string {
  const event = parsePgn(text.slice(0, 20_000))[0]?.headers.Event
  if (event && event !== '?' && !/^(casual|rated|live)\b/i.test(event)) return event
  return fileName.replace(/\.pgn$/i, '').trim() || 'Imported repertoire'
}

/**
 * Reads `text` and merges its games into `tree` (which may already hold moves). Returns
 * what happened. The tree is only changed by legal moves.
 */
export function importPgn(text: string, tree: RepertoireTree): PgnImportReport {
  const report: PgnImportReport = {
    games: 0,
    imported: 0,
    newMoves: 0,
    mergedMoves: 0,
    truncated: [],
    skipped: [],
    warnings: []
  }
  if (text.length > MAX_PGN_BYTES) {
    report.failure = 'The file is larger than 5 MB.'
    return report
  }

  const games = parsePgn(text)
  report.games = games.length
  const startFen = new Chess(DEFAULT_POSITION).fen()

  for (const [index, game] of games.entries()) {
    const name = gameName(game, index)
    for (const warning of game.warnings)
      report.warnings.push({ game: name, message: `${warning}.` })

    const fen = game.headers.FEN
    if (fen && normalizeFen(fen) !== normalizeFen(startFen)) {
      report.skipped.push({
        game: name,
        message: 'Starts from a set-up position; repertoires start from the opening position.'
      })
      continue
    }
    if (game.moves.length === 0) {
      report.skipped.push({ game: name, message: 'Has no moves.' })
      continue
    }

    const before = report.newMoves + report.mergedMoves
    addLine(tree, tree.root, game.moves, name, report)
    if (report.newMoves + report.mergedMoves > before) report.imported++
    else if (!report.truncated.some((t) => t.game === name)) {
      report.skipped.push({ game: name, message: 'Has no legal moves.' })
    }
  }

  if (report.imported === 0) {
    report.failure =
      games.length === 0
        ? 'No games were found in the file. Is it a PGN file?'
        : 'None of the games had a legal move to import.'
  }
  return report
}

/** FEN without the move counters, which don't change the position. */
function normalizeFen(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(' ')
}

/** Adds `moves` from `parent`, with each move's variations from the same position. */
function addLine(
  tree: RepertoireTree,
  parent: RepertoireNode,
  moves: readonly PgnMove[],
  game: string,
  report: PgnImportReport
): void {
  let node = parent
  for (const move of moves) {
    const childrenBefore = node.children.length
    let next: RepertoireNode | null
    try {
      next = tree.addMove(node, move.san, move.comment)
    } catch {
      next = null
    }

    if (next) {
      if (node.children.length > childrenBefore) report.newMoves++
      else {
        report.mergedMoves++
        // Keep the note already there; fill one in if there was none.
        if (move.comment && !next.annotation) next.annotation = move.comment
      }
    } else {
      report.truncated.push({
        game,
        message: `Truncated at ${moveLabel(node.ply + 1, move.san)}: not a legal move there.`
      })
    }

    // Variations are alternatives to this move, so they start where it was played,
    // whether or not the move itself was legal.
    for (const variation of move.variations) addLine(tree, node, variation, game, report)

    if (!next) return
    node = next
  }
}

/** Builds a new tree from a PGN file, for a repertoire played as `color`. */
export function treeFromPgn(
  text: string,
  color: Color
): { tree: RepertoireTree; report: PgnImportReport } {
  const tree = new RepertoireTree(color)
  return { tree, report: importPgn(text, tree) }
}
