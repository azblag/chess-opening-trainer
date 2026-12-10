import { describe, expect, it } from 'vitest'
import { RepertoireTree, type RepertoireNode } from '../repertoire/RepertoireTree'
import { chooseUrgentReply } from './chooseReply'
import { MIN_EASE, NEW_LINE, isDue, qualityFor, review, urgency, type LineSchedule } from './sm2'

const NOW = new Date('2026-12-10T12:00:00Z')
const days = (n: number): Date => new Date(NOW.getTime() + n * 86_400_000)

describe('qualityFor', () => {
  it('is perfect with no mistakes and a fail with any', () => {
    expect(qualityFor(0)).toBe(5)
    expect([1, 2, 3, 7].map(qualityFor)).toEqual([2, 1, 0, 0])
  })
})

describe('review', () => {
  it('schedules passes at 1 day, 6 days, then interval × ease', () => {
    let s: LineSchedule = NEW_LINE
    const intervals: number[] = []
    for (let i = 0; i < 4; i++) {
      s = review(s, 0, NOW).schedule
      intervals.push(s.intervalDays)
    }
    // Ease rises by 0.1 per perfect review: 2.6, 2.7, 2.8 ...
    expect(intervals).toEqual([1, 6, Math.round(6 * 2.7), Math.round(16 * 2.8)])
    expect(s.reps).toBe(4)
    expect(s.ease).toBeCloseTo(2.9)
  })

  it('sets the due date from the interval', () => {
    const { schedule, passed } = review(NEW_LINE, 0, NOW)
    expect(passed).toBe(true)
    expect(schedule.dueAt).toBe(days(1).toISOString())
  })

  it('makes a failed line due at once, resets its reps and lowers its ease', () => {
    const learned = review(review(NEW_LINE, 0, NOW).schedule, 0, NOW).schedule
    const { schedule, passed } = review(learned, 1, NOW)
    expect(passed).toBe(false)
    expect(schedule).toMatchObject({
      intervalDays: 0,
      reps: 0,
      lapses: 1,
      dueAt: NOW.toISOString()
    })
    expect(schedule.ease).toBeLessThan(learned.ease)
  })

  it('does not count a lapse for a line that was never learned', () => {
    expect(review(NEW_LINE, 2, NOW).schedule.lapses).toBe(0)
  })

  it('never lets the ease fall below 1.3', () => {
    let s: LineSchedule = NEW_LINE
    for (let i = 0; i < 10; i++) s = review(s, 3, NOW).schedule
    expect(s.ease).toBe(MIN_EASE)
  })
})

describe('isDue and urgency', () => {
  it('treats new lines as due, with urgency 0', () => {
    expect(isDue(NEW_LINE, NOW)).toBe(true)
    expect(urgency(NEW_LINE, NOW)).toBe(0)
  })

  it('ranks failed above overdue-free new lines, and new above lines not yet due', () => {
    const failed = review(NEW_LINE, 1, NOW).schedule
    const passed = review(NEW_LINE, 0, NOW).schedule
    expect(urgency(failed, NOW)).toBeGreaterThan(urgency(NEW_LINE, NOW))
    expect(urgency(passed, NOW)).toBeLessThan(urgency(NEW_LINE, NOW))
    expect(isDue(passed, NOW)).toBe(false)
    expect(isDue(passed, days(1))).toBe(true)
  })

  it('grows with how overdue a line is', () => {
    const passed = review(NEW_LINE, 0, NOW).schedule
    expect(urgency(passed, days(5))).toBeGreaterThan(urgency(passed, days(2)))
  })
})

describe('chooseUrgentReply', () => {
  // White repertoire: after 1. e4 the bot (Black) can play e5, c5 or e6.
  const tree = new RepertoireTree('white')
  tree.addLine(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])
  tree.addLine(['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5'])
  tree.addLine(['e4', 'c5', 'Nf3'])
  tree.addLine(['e4', 'e6', 'd4'])
  const afterE4 = tree.nodeAt(['e4'])!
  const leaf = (sans: string): RepertoireNode => tree.nodeAt(sans.split(' '))!

  it('steers toward the branch holding a failed line, deep in the subtree', () => {
    const failed = review(NEW_LINE, 1, NOW).schedule
    const schedules = new Map([[leaf('e4 e5 Nf3 Nf6 Nxe5'), failed]])
    const pick = (): string => chooseUrgentReply(afterE4, (n) => schedules.get(n), NOW, Math.random)
    for (let i = 0; i < 20; i++) expect(pick()).toBe('e5')
    expect(chooseUrgentReply(leaf('e4 e5 Nf3'), (n) => schedules.get(n), NOW)).toBe('Nf6')
  })

  it('avoids branches whose lines were all just passed', () => {
    const passed = review(NEW_LINE, 0, NOW).schedule
    const schedules = new Map([
      [leaf('e4 e5 Nf3 Nc6 Bc4'), passed],
      [leaf('e4 e5 Nf3 Nf6 Nxe5'), passed],
      [leaf('e4 c5 Nf3'), passed]
    ])
    expect(chooseUrgentReply(afterE4, (n) => schedules.get(n), NOW)).toBe('e6')
  })

  it('breaks ties at random among equally urgent branches', () => {
    const none = (): undefined => undefined
    expect(chooseUrgentReply(afterE4, none, NOW, () => 0)).toBe('e5')
    expect(chooseUrgentReply(afterE4, none, NOW, () => 0.5)).toBe('c5')
    expect(chooseUrgentReply(afterE4, none, NOW, () => 0.99)).toBe('e6')
  })

  it('still picks something when no line is due', () => {
    const later = review(review(NEW_LINE, 0, NOW).schedule, 0, NOW).schedule
    const all = (): LineSchedule => later
    expect(['e5', 'c5', 'e6']).toContain(chooseUrgentReply(afterE4, all, NOW))
  })
})
