// Picks the bot's reply in a drill: the branch leading to the user's most urgent line.

import type { RepertoireNode } from '../repertoire/RepertoireTree'
import { NEW_LINE, urgency, type LineSchedule } from './sm2'

/** Scores closer than this count as a tie, broken at random. */
const TIE = 1e-6

/**
 * Among the book replies at `node`, picks the one whose subtree holds the line with the
 * highest urgency. Leaves without a schedule count as new lines.
 */
export function chooseUrgentReply(
  node: RepertoireNode,
  scheduleOf: (leaf: RepertoireNode) => LineSchedule | undefined,
  now: Date,
  random: () => number = Math.random
): string {
  if (node.children.length === 0) throw new Error('No book reply to choose from')

  const best = (n: RepertoireNode): number =>
    n.children.length === 0
      ? urgency(scheduleOf(n) ?? NEW_LINE, now)
      : Math.max(...n.children.map(best))

  const scored = node.children.map((child) => ({ child, score: best(child) }))
  const top = Math.max(...scored.map((s) => s.score))
  const tied = scored.filter((s) => top - s.score < TIE)
  const pick = tied[Math.min(tied.length - 1, Math.floor(random() * tied.length))]
  return pick.child.san ?? ''
}
