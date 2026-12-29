import type { ReactNode } from 'react'
import styles from './AppLayout.module.css'

export function AppLayout({ header, children }: {
  header: ReactNode
  children: ReactNode
}) {
  return <div className={styles.shell}>
    <header className={styles.header}>
      <div className={styles.headerInner}>{header}</div>
    </header>
    <main className={styles.main}>{children}</main>
  </div>
}
