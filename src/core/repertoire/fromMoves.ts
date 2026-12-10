// Rebuilds a RepertoireTree from stored moves (as the database returns them).

import type { Color } from '../game'
import { RepertoireTree, type RepertoireNode } from './RepertoireTree'

export interface StoredMove {
  id: number
  parentId: number
  san: string
  annotation: string | null
}

export interface LoadedTree {
  tree: RepertoireTree
  /** The stored id of each node, for saving progress against it. */
  nodeIds: Map<RepertoireNode, number>
}

/**
 * Builds the tree. Moves must list parents before children (the database orders them
 * by ply). Every move is checked again, so a corrupted row fails loudly here.
 */
export function treeFromMoves(
  color: Color,
  rootId: number,
  moves: readonly StoredMove[]
): LoadedTree {
  const tree = new RepertoireTree(color)
  const byId = new Map<number, RepertoireNode>([[rootId, tree.root]])
  const nodeIds = new Map<RepertoireNode, number>([[tree.root, rootId]])

  for (const move of moves) {
    const parent = byId.get(move.parentId)
    if (!parent) throw new Error(`Move ${move.id} (${move.san}) has no parent ${move.parentId}`)
    const node = tree.addMove(parent, move.san, move.annotation ?? undefined)
    byId.set(move.id, node)
    nodeIds.set(node, move.id)
  }
  return { tree, nodeIds }
}
