// A repertoire as a tree of moves. Lines that share a start share nodes, so a branch
// point is a node with more than one child. Every move is checked with chess.js.

import { Chess, DEFAULT_POSITION } from 'chess.js'
import type { Color } from '../game'
import type { LineMove } from './movetext'

export interface RepertoireNode {
  /** Null only for the root (the starting position). */
  readonly san: string | null
  /** The move in UCI form (e2e4, e7e8q), as the engine and the board use it. */
  readonly uci: string | null
  /** The position after this move. */
  readonly fen: string
  /** Half-moves from the start: 0 for the root, 1 for White's first move. */
  readonly ply: number
  annotation?: string
  readonly parent: RepertoireNode | null
  /** In the order they were first added. */
  readonly children: RepertoireNode[]
}

export interface RepertoireLine {
  /** Stable id: the moves in SAN, space-separated. */
  key: string
  /** The moves from the first to the leaf (the root is not included). */
  nodes: RepertoireNode[]
}

export interface AddLineResult {
  /** New nodes created. */
  added: number
  /** Moves that were already in the tree. */
  existing: number
  /** Moves whose annotation differed from the one already stored (the first one is kept). */
  annotationConflicts: { key: string; kept: string; ignored: string }[]
}

export class IllegalMoveError extends Error {
  constructor(
    readonly ply: number,
    readonly san: string,
    readonly fen: string
  ) {
    super(`Illegal move ${moveLabel(ply, san)}`)
    this.name = 'IllegalMoveError'
  }
}

/** "5. d3" for White's moves, "5... d6" for Black's. */
export function moveLabel(ply: number, san: string): string {
  const number = Math.ceil(ply / 2)
  return ply % 2 === 1 ? `${number}. ${san}` : `${number}... ${san}`
}

export class RepertoireTree {
  readonly root: RepertoireNode

  constructor(
    /** The side the user plays. */
    readonly color: Color,
    startFen: string = DEFAULT_POSITION
  ) {
    this.root = {
      san: null,
      uci: null,
      fen: new Chess(startFen).fen(),
      ply: 0,
      parent: null,
      children: []
    }
  }

  /**
   * Adds a line from the root. Moves already in the tree are shared. Throws
   * IllegalMoveError, leaving the tree unchanged, if any move is illegal.
   */
  addLine(moves: readonly (string | LineMove)[]): AddLineResult {
    // Check the whole line first so a bad move doesn't leave half a line behind.
    const steps: { san: string; uci: string; fen: string; annotation?: string }[] = []
    const chess = new Chess(this.root.fen)
    for (const [i, input] of moves.entries()) {
      const { san, annotation } = typeof input === 'string' ? { san: input } : input
      let move
      try {
        move = chess.move(san)
      } catch {
        throw new IllegalMoveError(i + 1, san, chess.fen())
      }
      steps.push({
        san: move.san,
        uci: move.from + move.to + (move.promotion ?? ''),
        fen: chess.fen(),
        ...(annotation ? { annotation } : {})
      })
    }

    const result: AddLineResult = { added: 0, existing: 0, annotationConflicts: [] }
    let node = this.root
    for (const step of steps) {
      let child = this.child(node, step.san)
      if (child) {
        result.existing++
        if (step.annotation && child.annotation && step.annotation !== child.annotation) {
          result.annotationConflicts.push({
            key: keyOf(this.path(child)),
            kept: child.annotation,
            ignored: step.annotation
          })
        } else if (step.annotation) child.annotation = step.annotation
      } else {
        child = {
          san: step.san,
          uci: step.uci,
          fen: step.fen,
          ply: node.ply + 1,
          ...(step.annotation ? { annotation: step.annotation } : {}),
          parent: node,
          children: []
        }
        node.children.push(child)
        result.added++
      }
      node = child
    }
    return result
  }

  /**
   * Adds one move after `parent` (or returns it if it's already there). Throws
   * IllegalMoveError if the move isn't legal in that position.
   */
  addMove(parent: RepertoireNode, san: string, annotation?: string): RepertoireNode {
    const chess = new Chess(parent.fen)
    let move
    try {
      move = chess.move(san)
    } catch {
      throw new IllegalMoveError(parent.ply + 1, san, parent.fen)
    }
    const existing = this.child(parent, move.san)
    if (existing) return existing
    const node: RepertoireNode = {
      san: move.san,
      uci: move.from + move.to + (move.promotion ?? ''),
      fen: chess.fen(),
      ply: parent.ply + 1,
      ...(annotation ? { annotation } : {}),
      parent,
      children: []
    }
    parent.children.push(node)
    return node
  }

  /** The book move from `node` matching this SAN, if there is one. */
  child(node: RepertoireNode, san: string): RepertoireNode | undefined {
    return node.children.find((c) => c.san === san)
  }

  /** The node reached by these moves from the root, if they are all in the book. */
  nodeAt(sans: readonly string[]): RepertoireNode | undefined {
    let node: RepertoireNode | undefined = this.root
    for (const san of sans) {
      node = node && this.child(node, san)
      if (!node) return undefined
    }
    return node
  }

  /** The moves leading to `node`, from the first move (the root is not included). */
  path(node: RepertoireNode): RepertoireNode[] {
    const nodes: RepertoireNode[] = []
    for (let n: RepertoireNode | null = node; n?.parent; n = n.parent) nodes.unshift(n)
    return nodes
  }

  /** Every root-to-leaf line, depth first, in the order the branches were added. */
  lines(): RepertoireLine[] {
    const lines: RepertoireLine[] = []
    const walk = (node: RepertoireNode, path: RepertoireNode[]): void => {
      if (node.children.length === 0) {
        if (path.length) lines.push({ key: keyOf(path), nodes: path })
        return
      }
      for (const child of node.children) walk(child, [...path, child])
    }
    walk(this.root, [])
    return lines
  }

  /** Whether the user is to move at this node (so the next book move is theirs). */
  isUserToMove(node: RepertoireNode): boolean {
    return (node.fen.split(' ')[1] === 'w') === (this.color === 'white')
  }

  /** The number of moves (nodes other than the root). */
  get size(): number {
    let count = 0
    const walk = (node: RepertoireNode): void => {
      for (const child of node.children) {
        count++
        walk(child)
      }
    }
    walk(this.root)
    return count
  }
}

function keyOf(nodes: readonly RepertoireNode[]): string {
  return nodes.map((n) => n.san).join(' ')
}
