import type { ReactNode, RefObject } from 'react'
import { Dialog as Primitive } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import styles from './App.module.css'

export function Dialog({ title, closeLabel, close, initialFocus, children }: {
  title: string
  closeLabel: string
  close: () => void
  initialFocus?: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  return <Primitive.Root open disablePointerDismissal onOpenChange={(open) => { if (!open) close() }}>
    <Primitive.Portal>
      <Primitive.Backdrop className={styles.backdrop} />
      <Primitive.Popup className={styles.dialog} initialFocus={initialFocus}>
        <div className={styles.dialogHeader}>
          <Primitive.Title>{title}</Primitive.Title>
          <Primitive.Close className={styles.icon} aria-label={closeLabel}><X size={20} /></Primitive.Close>
        </div>
        {children}
      </Primitive.Popup>
    </Primitive.Portal>
  </Primitive.Root>
}
