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

export function average(solves: Solve[], size: 5 | 12): number | null {
  if (solves.length < size) return null
  const times = solves.slice(0, size).map(value).sort((a, b) => a - b).slice(1, -1)
  return times.reduce((sum, time) => sum + time, 0) / times.length
}
