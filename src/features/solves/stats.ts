import type { Penalty } from '../timer/clock'

export interface Solve {
  id: string
  sessionId: string
  ms: number
  penalty: Penalty
  scramble: string
  createdAt: number
}

function value(solve: Solve) {
  if (solve.penalty === 'DNF') return Infinity
  return Math.floor(solve.ms / 10) * 10 + (solve.penalty === '+2' ? 2000 : 0)
}

export function best(solves: Solve[]) {
  const fastest = solves.reduce((minimum, solve) => Math.min(minimum, value(solve)), Infinity)
  return Number.isFinite(fastest) ? fastest : null
}

export function average(solves: Solve[], size: number): number | null {
  if (solves.length < size) return null
  const times = solves.slice(0, size).map(value).sort((a, b) => a - b).slice(1, -1)
  return times.reduce((sum, time) => sum + time, 0) / times.length
}

export function mean(solves: Solve[]): number | null {
  if (!solves.length) return null
  const total = solves.reduce((sum, solve) => sum + value(solve), 0)
  return Number.isFinite(total) ? total / solves.length : Infinity
}

export interface PersonalRecord {
  kind: 'single' | 'ao5' | 'ao12'
  ms: number
}

export function personalRecords(solve: Solve, previous: Solve[]): PersonalRecord[] {
  const records: PersonalRecord[] = []
  const previousBest = best(previous)
  const single = value(solve)
  if (previousBest !== null && single < previousBest) records.push({ kind: 'single', ms: single })

  for (const size of [5, 12] as const) {
    const current = average([solve, ...previous.slice(0, size - 1)], size)
    if (current === null || !Number.isFinite(current)) continue
    const displayed = Math.floor(current / 10)
    let priorBest = Infinity
    for (let start = 0; start + size <= previous.length; start++) {
      const earlier = average(previous.slice(start, start + size), size)
      if (earlier !== null) priorBest = Math.min(priorBest, Math.floor(earlier / 10))
      if (priorBest <= displayed) break
    }
    if (Number.isFinite(priorBest) && displayed < priorBest) {
      records.push({ kind: size === 5 ? 'ao5' : 'ao12', ms: current })
    }
  }
  return records
}
