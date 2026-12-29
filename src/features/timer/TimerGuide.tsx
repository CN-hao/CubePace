import { Button } from '@base-ui/react/button'
import { X } from 'lucide-react'
import type { Messages } from '../../app/strings'
import styles from './Timer.module.css'

export function TimerGuide({ t, onDismiss }: { t: Messages; onDismiss: () => void }) {
  return <div className={styles.guide}>
    <p id="timer-guide">
      <span className={styles.desktop}>{t.guideKeyboard}</span>
      <span className={styles.touch}>{t.guideTouch}</span>
    </p>
    <Button type="button" aria-label={t.dismissGuide} onClick={onDismiss}>
      <X size={16} aria-hidden="true" />
    </Button>
  </div>
}
