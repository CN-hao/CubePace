import type { ReactNode } from 'react'
import styles from './AppLayout.module.css'

export function AppLayout({ header, children, mode }: {
  header: ReactNode
  children: ReactNode
  mode: 'workspace' | 'document'
}) {
  return <div className={styles.shell}>
    <header className={styles.header}>
      <div className={styles.headerInner}>{header}</div>
    </header>
    <main className={`${styles.main} ${styles[mode]}`}>{children}</main>
  </div>
}
