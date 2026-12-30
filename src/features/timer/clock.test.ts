import { describe, expect, it } from 'vitest'
import { formatResult, inspectionPenalty, release, type Clock } from './clock'
import { average, mean, type Solve } from '../solves/stats'

describe('practice timing', () => {
  const idle: Clock = { phase: 'idle' }
  const held: Clock = { phase: 'holding', since: 100, previous: idle }

  it('starts on release only after the hold', () => {
    expect(release(held, 399, false)).toEqual(idle)
    expect(release(held, 400, false)).toEqual({ phase: 'running', since: 400, penalty: 'none' })
    expect(release(held, 400, true)).toEqual({ phase: 'inspection', since: 400 })
  })

  it('applies penalties at the inspection thresholds', () => {
    expect([14999, 15000, 16999, 17000].map(inspectionPenalty)).toEqual(['none', '+2', '+2', 'DNF'])
    expect(formatResult(59_250, '+2')).toBe('1:01.25+')
  })

  it('drops one best and one worst time for ao5', () => {
    const solves: Solve[] = [1, 2, 3, 4, 5].map((n) => ({
      id: String(n), sessionId: 'default', createdAt: n, scramble: '', ms: n * 1000, penalty: 'none',
    }))
    solves[4].penalty = 'DNF'
    expect(average(solves, 5)).toBe(3000)
    solves[3].penalty = 'DNF'
    expect(average(solves, 5)).toBe(Infinity)
    expect(average(solves, 12)).toBeNull()
  })

  it('calculates the session mean and keeps DNF visible', () => {
    const solves: Solve[] = [1000, 2000, 3000].map((ms, index) => ({
      id: String(index), sessionId: 'default', createdAt: index, scramble: '', ms, penalty: 'none',
    }))
    expect(mean(solves)).toBe(2000)
    solves[2].penalty = 'DNF'
    expect(mean(solves)).toBe(Infinity)
  })
})
