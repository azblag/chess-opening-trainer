import { useEffect, useState } from 'react'
import { treeFromMoves } from '../../../core/repertoire/fromMoves'
import type { RepertoireNode, RepertoireTree } from '../../../core/repertoire/RepertoireTree'
import type { RepertoireSummary, StoredLine } from '../../../shared/ipc'

export interface LoadedRepertoire {
  summary: RepertoireSummary
  tree: RepertoireTree
  nodeIds: Map<RepertoireNode, number>
  /** Each line's schedule, as loaded. */
  lines: StoredLine[]
}

export type RepertoireLoad =
  | { kind: 'loading' }
  | { kind: 'ready'; repertoire: LoadedRepertoire }
  | { kind: 'empty' }
  | { kind: 'error'; message: string }

/**
 * Loads a repertoire from the database through the preload API. With no id, the first
 * one is used (the home screen, task 17, will let the user choose). Bump `version` to
 * load it again after it changed (an import into it).
 */
export function useRepertoire(id?: number, version = 0): RepertoireLoad {
  // Tagged with the request it answers, so an older load is never shown for a newer one.
  const request = `${id ?? 'first'}:${version}`
  const [load, setLoad] = useState<{ request: string; load: RepertoireLoad } | null>(null)

  useEffect(() => {
    let cancelled = false
    const run = async (): Promise<RepertoireLoad> => {
      const targetId = id ?? (await window.api.listRepertoires())[0]?.id
      if (targetId === undefined) return { kind: 'empty' }
      const data = await window.api.getRepertoire(targetId)
      if (!data) return { kind: 'empty' }
      const { tree, nodeIds } = treeFromMoves(data.color, data.rootId, data.moves)
      const summary: RepertoireSummary = {
        id: data.id,
        name: data.name,
        color: data.color,
        source: data.source,
        description: data.description,
        lineCount: data.lineCount
      }
      return { kind: 'ready', repertoire: { summary, tree, nodeIds, lines: data.lines } }
    }
    run()
      .catch((e: unknown): RepertoireLoad => ({
        kind: 'error',
        message: e instanceof Error ? e.message : String(e)
      }))
      .then((result) => {
        if (!cancelled) setLoad({ request, load: result })
      })
    return () => {
      cancelled = true
    }
  }, [id, version, request])

  return load?.request === request ? load.load : { kind: 'loading' }
}
