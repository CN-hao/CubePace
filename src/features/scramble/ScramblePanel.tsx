import { lazy, Suspense, type ReactNode } from 'react'
import type { Messages } from '../../app/strings'
import styles from './ScramblePanel.module.css'

const Preview = lazy(() => import('./ScramblePreview'))

export function ScramblePanel({ scramble, state, t, actions }: {
  scramble: string
  state: 'pending' | 'ready' | 'error'
  t: Messages
  actions: ReactNode
}) {
  const hasPreview = Boolean(scramble) && state !== 'error'

  return <section className={styles.panel} aria-label={t.scramble}>
    <div className={styles.header}>
      <div className={styles.heading}>
        <h2>{t.scramble}</h2>
        <span className={styles.event}>3×3</span>
      </div>
      <div className={styles.actions}>{actions}</div>
    </div>
    <div className={styles.content}>
      <p data-testid="scramble" className={styles.moves} aria-busy={state === 'pending'}>
        {state === 'error' ? t.scrambleError : scramble || t.generating}
      </p>
      <div className={styles.preview} role={hasPreview ? 'img' : undefined} aria-label={hasPreview ? t.preview : undefined}>
        {hasPreview && <Suspense fallback={null}><Preview scramble={scramble} /></Suspense>}
      </div>
    </div>
  </section>
}
