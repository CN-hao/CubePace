import Dexie, { type EntityTable } from 'dexie'
import { personalRecords, type Solve } from './stats'

export interface Session {
  id: string
  name: string
  createdAt: number
}

export const INITIAL_SESSION = 'default'

export const db = new Dexie('CubePace') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  solves: EntityTable<Solve, 'id'>
}

db.version(1).stores({ sessions: 'id, createdAt', solves: 'id, sessionId' })
db.on('populate', () =>
  db.sessions.add({ id: INITIAL_SESSION, name: '', createdAt: 0 }),
)

export function readTraining() {
  return db.transaction('r', db.sessions, db.solves, async () => ({
    sessions: await db.sessions.orderBy('createdAt').toArray(),
    solves: (await db.solves.toArray()).sort((a, b) => b.createdAt - a.createdAt),
  }))
}

export async function exportTraining() {
  const training = await readTraining()
  return JSON.stringify({ format: 'cubepace', version: 1, ...training })
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  return 'id' in value && typeof value.id === 'string' && value.id.length > 0
    && 'name' in value && typeof value.name === 'string' && value.name.length <= 60
    && 'createdAt' in value && typeof value.createdAt === 'number' && Number.isSafeInteger(value.createdAt)
}

function isSolve(value: unknown): value is Solve {
  if (!value || typeof value !== 'object') return false
  return 'id' in value && typeof value.id === 'string' && value.id.length > 0
    && 'sessionId' in value && typeof value.sessionId === 'string'
    && 'ms' in value && typeof value.ms === 'number' && Number.isSafeInteger(value.ms) && value.ms >= 0
    && 'createdAt' in value && typeof value.createdAt === 'number'
    && Number.isSafeInteger(value.createdAt) && Math.abs(value.createdAt) <= 8.64e15
    && 'scramble' in value && typeof value.scramble === 'string' && value.scramble.length <= 300
    && 'penalty' in value && (value.penalty === 'none' || value.penalty === '+2' || value.penalty === 'DNF')
}

export async function importTraining(content: string) {
  const data = JSON.parse(content) as unknown
  if (!data || typeof data !== 'object' || !('format' in data) || data.format !== 'cubepace'
    || !('version' in data) || data.version !== 1
    || !('sessions' in data) || !Array.isArray(data.sessions) || !data.sessions.every(isSession)
    || !('solves' in data) || !Array.isArray(data.solves) || !data.solves.every(isSolve)) {
    throw new Error('Invalid CubePace backup')
  }
  const sessions: Session[] = data.sessions
  const solves: Solve[] = data.solves
  const sessionIds = new Set(sessions.map((session) => session.id))
  if (solves.some((solve) => !sessionIds.has(solve.sessionId))) throw new Error('Missing session')
  await db.transaction('rw', db.sessions, db.solves, async () => {
    const currentSessions = new Set(await db.sessions.toCollection().primaryKeys())
    const currentSolves = new Set(await db.solves.toCollection().primaryKeys())
    for (const session of sessions) {
      if (currentSessions.has(session.id)) continue
      await db.sessions.add(session)
      currentSessions.add(session.id)
    }
    for (const solve of solves) {
      if (currentSolves.has(solve.id)) continue
      await db.solves.add(solve)
      currentSolves.add(solve.id)
    }
  })
}

export function savePracticeSolve(solve: Solve) {
  return db.transaction('rw', db.solves, async () => {
    if (await db.solves.get(solve.id)) return []
    const previous = await db.solves.where('sessionId').equals(solve.sessionId).toArray()
    previous.sort((a, b) => b.createdAt - a.createdAt)
    const records = personalRecords(solve, previous)
    await db.solves.add(solve)
    return records
  })
}
