import { describe, expect, it } from 'vitest'
import { MAX_ELO, MIN_ELO, UCI_ELO_FLOOR, strengthSettings } from './strength'

const option = (elo: number, name: string): string | undefined =>
  strengthSettings(elo).options.find(([n]) => n === name)?.[1]

describe('strengthSettings', () => {
  it('uses UCI_Elo from the floor upwards, with no depth cap', () => {
    for (const elo of [UCI_ELO_FLOOR, 1800, MAX_ELO]) {
      expect(option(elo, 'UCI_LimitStrength')).toBe('true')
      expect(option(elo, 'UCI_Elo')).toBe(String(elo))
      expect(strengthSettings(elo).depth).toBeUndefined()
    }
  })

  it('switches to Skill Level and a depth cap below the floor', () => {
    const low = strengthSettings(MIN_ELO)
    expect(option(MIN_ELO, 'UCI_LimitStrength')).toBe('false')
    expect(option(MIN_ELO, 'UCI_Elo')).toBeUndefined()
    expect(option(MIN_ELO, 'Skill Level')).toBe('0')
    expect(low.depth).toBe(1)

    expect(option(UCI_ELO_FLOOR - 1, 'Skill Level')).toBe('10')
    expect(strengthSettings(UCI_ELO_FLOOR - 1).depth).toBe(5)
  })

  it('gets stronger as the Elo rises below the floor', () => {
    let lastSkill = -1
    let lastDepth = 0
    for (let elo = MIN_ELO; elo < UCI_ELO_FLOOR; elo += 40) {
      const skill = Number(option(elo, 'Skill Level'))
      const depth = strengthSettings(elo).depth ?? 0
      expect(skill).toBeGreaterThanOrEqual(lastSkill)
      expect(depth).toBeGreaterThanOrEqual(lastDepth)
      lastSkill = skill
      lastDepth = depth
    }
  })

  it('clamps out-of-range values to the slider range', () => {
    expect(strengthSettings(200)).toEqual(strengthSettings(MIN_ELO))
    expect(strengthSettings(4000)).toEqual(strengthSettings(MAX_ELO))
    expect(option(1500.6, 'UCI_Elo')).toBe('1501')
  })

  it('resets Skill Level when turning UCI_Elo on, so a low-Elo setting does not linger', () => {
    expect(option(1600, 'Skill Level')).toBe('20')
  })
})
