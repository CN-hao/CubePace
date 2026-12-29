export type Penalty = 'none' | '+2' | 'DNF'

export const HOLD_MS = 300

export type Clock =
  | { phase: 'idle'; last?: { ms: number; penalty: Penalty } }
  | { phase: 'inspection'; since: number }
  | { phase: 'running'; since: number; penalty: Penalty }
  | { phase: 'holding'; since: number; previous: IdleOrInspection }

type IdleOrInspection = Extract<Clock, { phase: 'idle' | 'inspection' }>

export function inspectionPenalty(elapsed: number): Penalty {
  if (elapsed >= 17_000) return 'DNF'
  return elapsed >= 15_000 ? '+2' : 'none'
}

export function release(clock: Clock, now: number, inspection: boolean): Clock {
  if (clock.phase !== 'holding') return clock
  if (now - clock.since < HOLD_MS) return clock.previous
  if (clock.previous.phase === 'inspection') {
    return { phase: 'running', since: now, penalty: inspectionPenalty(now - clock.previous.since) }
  }
  return inspection ? { phase: 'inspection', since: now } : { phase: 'running', since: now, penalty: 'none' }
}

export function formatTime(ms: number) {
  const centiseconds = Math.floor(Math.max(0, ms) / 10)
  const seconds = Math.floor(centiseconds / 100)
  const fraction = String(centiseconds % 100).padStart(2, '0')
  if (seconds < 60) return seconds + '.' + fraction
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + '.' + fraction
}

export function formatResult(ms: number, penalty: Penalty) {
  if (penalty === 'DNF') return 'DNF'
  return penalty === '+2' ? formatTime(ms + 2000) + '+' : formatTime(ms)
}
