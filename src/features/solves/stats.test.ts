import { describe, expect, it } from 'vitest'
import { personalRecords, type Solve } from './stats'

const solve = (ms: number, penalty: Solve['penalty'] = 'none'): Solve => ({
  id: '', sessionId: 'practice', ms, penalty, scramble: '', createdAt: 0,
})

describe('personal records', () => {
  it('skips first results, ties and non-finite single times', () => {
    expect(personalRecords(solve(5000), [])).toEqual([])
    expect(personalRecords(solve(8000, '+2'), [solve(10000)])).toEqual([])
    expect(personalRecords(solve(5000, 'DNF'), [solve(10000)])).toEqual([])
    expect(personalRecords(solve(5000), [solve(10000, 'DNF')])).toEqual([])
    expect(personalRecords(solve(8000, '+2'), [solve(11000)])).toEqual([{ kind: 'single', ms: 10000 }])
  })

  it('detects multiple records on the same solve', () => {
    const previous = [...[6000, 6000], ...Array<number>(10).fill(7000)].map((ms) => solve(ms))
    expect(personalRecords(solve(5000), previous).map(({ kind }) => kind)).toEqual(['single', 'ao5', 'ao12'])
  })

  it('compares against the full session and skips the first valid average', () => {
    const recent = [6000, 6000, 7000, 7000, 7000].map((ms) => solve(ms))
    expect(personalRecords(solve(5000), recent.slice(0, 4)).map(({ kind }) => kind)).toEqual(['single'])
    const past = [...recent, ...Array.from({ length: 5 }, () => solve(5500))]
    expect(personalRecords(solve(5000), past).map(({ kind }) => kind)).toEqual(['single'])
  })
})
