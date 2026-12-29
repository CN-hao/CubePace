import { Button } from '@base-ui/react/button'
import { ChevronRight, History, MoreHorizontal } from 'lucide-react'
import type { Language, Messages } from '../../app/strings'
import { formatResult } from '../timer/clock'
import type { Solve } from './stats'
import styles from './SolveList.module.css'

export function SolveList({ solves, t, language, all, showAll, edit }: {
  solves: Solve[]
  t: Messages
  language: Language
  all: boolean
  showAll: () => void
  edit: (solve: Solve) => void
}) {
  const date = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
  const visible = all ? solves : solves.slice(0, 7)
  return <section className={styles.panel} aria-label={all ? t.history : t.recent}>
    <div className={styles.header}>
      <h2><History size={19} /> {all ? t.history : t.recent}</h2>
      {!all && solves.length > 0 && <Button className={styles.link} onClick={showAll}>{t.all} <ChevronRight size={15} /></Button>}
    </div>
    {visible.length === 0 ? <div className={styles.empty}>
      <strong>{t.empty}</strong>
      {all && <p>{t.emptyHint}</p>}
    </div> : <ol className={styles.rows}>
      {visible.map((solve, index) => <li key={solve.id}>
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
