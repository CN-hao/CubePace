import { Button } from '@base-ui/react/button'
import { ChevronRight, History, MoreHorizontal } from 'lucide-react'
import type { Language, Messages } from '../../app/strings'
import { formatResult } from '../timer/clock'
import type { Solve } from './stats'
import styles from './SolveList.module.css'

export function SolveList({ solves, t, language, compact, showAll, edit }: {
  solves: Solve[]
  t: Messages
  language: Language
  compact: boolean
  showAll: () => void
  edit: (solve: Solve) => void
}) {
  const date = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
  const title = compact ? t.recent : t.history
  return <section className={compact ? styles.compact : styles.panel} aria-label={title}>
    <div className={styles.header}>
      <h2><History size={19} /> {title}</h2>
      {compact && solves.length > 0 && <Button className={styles.link} onClick={showAll}>{t.all} <ChevronRight size={15} /></Button>}
    </div>
    {solves.length === 0 ? <div className={styles.empty}>
      <strong>{t.empty}</strong>
      {!compact && <p>{t.emptyHint}</p>}
    </div> : <ol className={styles.rows} tabIndex={compact ? 0 : undefined} aria-label={compact ? title : undefined}>
      {solves.map((solve, index) => <li key={solve.id}>
        <Button className={styles.row} onClick={() => edit(solve)} aria-label={t.edit + ' ' + formatResult(solve.ms, solve.penalty)}>
          <span className={styles.index}>{String(solves.length - index).padStart(2, '0')}</span>
          <strong>{formatResult(solve.ms, solve.penalty)}</strong>
          <time dateTime={new Date(solve.createdAt).toISOString()}>{date.format(solve.createdAt)}</time>
          <MoreHorizontal size={16} />
        </Button>
      </li>)}
    </ol>}
  </section>
}
