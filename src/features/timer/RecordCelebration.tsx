import { useEffect, useRef } from 'react'
import { Trophy } from 'lucide-react'
import type { Messages } from '../../app/strings'
import type { PersonalRecord } from '../solves/stats'
import { formatTime } from './clock'
import styles from './RecordCelebration.module.css'

export function RecordCelebration({ records, t }: { records: PersonalRecord[]; t: Messages }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const surface = canvas.current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!surface || motion.matches) return

    let cancelled = false
    let reset: (() => void) | undefined
    const stop = () => { if (motion.matches) reset?.() }
    motion.addEventListener('change', stop)
    void import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled || motion.matches) return
      const burst = confetti.create(surface, { resize: true, disableForReducedMotion: true })
      reset = () => burst.reset()
      const options = {
        particleCount: 34, spread: 55, startVelocity: 29, ticks: 105, scalar: 0.8,
        colors: ['#d8ff53', '#f4ffe2', '#ffbd76', '#92df5c'],
      }
      void burst({ ...options, angle: 59, origin: { x: 0.24, y: 0.64 } })
      void burst({ ...options, angle: 121, origin: { x: 0.76, y: 0.64 } })
    }).catch(() => undefined)

    return () => {
      cancelled = true
      motion.removeEventListener('change', stop)
      reset?.()
    }
  }, [])

  return <div className={styles.overlay}>
    <canvas className={styles.canvas} ref={canvas} aria-hidden="true" />
    <div className={styles.notice} role="status">
      <strong><Trophy size={16} aria-hidden="true" /> {t.personalBest}</strong>
      <ul>
        {records.map(({ kind, ms }) => <li key={kind}>
          <span>{kind === 'single' ? t.best : kind}</span> {formatTime(ms)}
        </li>)}
      </ul>
    </div>
  </div>
}
