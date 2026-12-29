import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import styles from './App.module.css'

export function Dialog({ title, closeLabel, close, children }: {
  title: string
  closeLabel: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="dialog-title" onCancel={(event) => {
    event.preventDefault()
    close()
  }}>
    <div className={styles.dialogHeader}>
      <h2 id="dialog-title">{title}</h2>
      <button type="button" className={styles.icon} aria-label={closeLabel} onClick={close}><X size={20} /></button>
    </div>
    {children}
  </dialog>
}
