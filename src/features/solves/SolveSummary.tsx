import { Layers3, Trophy } from 'lucide-react'
import type { Messages } from '../../app/strings'
import { formatTime } from '../timer/clock'
import { average, best, type Solve } from './stats'
import styles from './SolveSummary.module.css'

function showValue(value: number | null) {
  if (value === null) return '—'
  return Number.isFinite(value) ? formatTime(value) : 'DNF'
}

export function SolveSummary({ solves, t, compact }: { solves: Solve[]; t: Messages; compact: boolean }) {
  return <section className={compact ? styles.compact : styles.summary} aria-label={t.result}>
    <div><span><Layers3 size={16} /> {t.total}</span><strong>{solves.length}</strong></div>
    <div><span><Trophy size={16} /> {t.best}</span><strong>{showValue(best(solves))}</strong></div>
    <div><span>ao5</span><strong title={t.ao5}>{showValue(average(solves, 5))}</strong></div>
    <div><span>ao12</span><strong title={t.ao12}>{showValue(average(solves, 12))}</strong></div>
  </section>
}
