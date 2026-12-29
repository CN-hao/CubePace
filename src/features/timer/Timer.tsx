import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Keyboard, Timer as TimerIcon } from 'lucide-react'
import type { Messages } from '../../app/strings'
import { formatResult, formatTime, HOLD_MS, inspectionPenalty, release, type Clock, type Penalty } from './clock'
import styles from './Timer.module.css'

interface Props {
  enabled: boolean
  inspection: boolean
  t: Messages
  onActivity: (active: boolean) => void
  onSolve: (ms: number, penalty: Penalty) => void
  last?: { ms: number; penalty: Penalty }
}

export function Timer({ enabled, inspection, t, onSolve, onActivity, last }: Props) {
  const clock = useRef<Clock>({ phase: 'idle' })
  const input = useRef<'keyboard' | number | null>(null)
  const [display, setDisplay] = useState(clock.current)
  const [now, setNow] = useState(0)

  function update(next: Clock, at: number) {
    if ((next.phase === 'idle') !== (clock.current.phase === 'idle')) onActivity(next.phase !== 'idle')
    clock.current = next
    setDisplay(next)
    setNow(at)
  }

  function press(source: 'keyboard' | number) {
    const current = clock.current
    if (input.current !== null || current.phase === 'holding') return
    const at = performance.now()
    if (current.phase === 'running') {
      const ms = Math.floor(at - current.since)
      input.current = source
      update({ phase: 'idle' }, at)
      onSolve(ms, current.penalty)
      return
    }
    if (!enabled) return
    input.current = source
    update({ phase: 'holding', since: at, previous: current }, at)
  }

  function end(source: 'keyboard' | number) {
    if (input.current !== source) return
    input.current = null
    const at = performance.now()
    update(release(clock.current, at, inspection), at)
  }

  function cancel(source?: number) {
    if (source !== undefined && input.current !== source) return
    input.current = null
    if (clock.current.phase === 'holding') update(clock.current.previous, performance.now())
  }

  useEffect(() => {
    if (display.phase === 'idle') return
    let frame = 0
    const tick = (time: number) => {
      setNow(time)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [display.phase])

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Escape' && clock.current.phase !== 'running' && clock.current.phase !== 'idle') {
        input.current = null
        update({ phase: 'idle' }, performance.now())
      }
      if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target as HTMLElement | null
      if (document.querySelector('dialog[open]') || target?.closest('input, textarea, select, button:not([data-timer]), a, [contenteditable="true"]')) return
      event.preventDefault()
      if (!event.repeat) press('keyboard')
    }
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space' && input.current === 'keyboard') {
        event.preventDefault()
        end('keyboard')
      }
    }
    const blur = () => cancel()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  })

  const previous = display.phase === 'holding' ? display.previous : display
  const inspecting = previous.phase === 'inspection'
  const ready = display.phase === 'holding' && now - display.since >= HOLD_MS
  const inspectionMs = inspecting ? Math.max(0, now - previous.since) : 0
  const penalty = inspectionPenalty(inspectionMs)
  const result = last
  let digits = result ? formatResult(result.ms, result.penalty) : '0.00'
  if (display.phase === 'running') digits = formatTime(now - display.since)
  if (inspecting) digits = penalty === 'none' ? String(Math.ceil((15000 - inspectionMs) / 1000)) : penalty
  const status = ready ? (inspection && !inspecting ? t.inspectReady : t.ready)
    : display.phase === 'holding' ? t.holding
      : display.phase === 'running' ? t.running : inspecting ? t.inspectionRunning : ''
  const hint = display.phase === 'running' ? t.stop : inspecting ? t.inspectionHint : t.hold

  function pointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return
    event.preventDefault()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    event.currentTarget.setPointerCapture(event.pointerId)
    press(event.pointerId)
  }

  return <button
    type="button" data-timer data-phase={display.phase} data-tone={ready ? 'ready' : display.phase === 'holding' ? 'holding' : 'normal'}
    className={styles.timer}
    aria-label={t.touch}
    onPointerDown={pointerDown}
    onPointerUp={(event) => end(event.pointerId)}
    onPointerCancel={(event) => cancel(event.pointerId)}
    onLostPointerCapture={(event) => cancel(event.pointerId)}
  >
    <span className={styles.corner}><TimerIcon size={17} /> 3×3</span>
    <span className={styles.center}>
      <span className={styles.digits} data-testid="clock">{digits}</span>
      <span className={styles.status} role="status">{status}</span>
    </span>
    <span className={styles.hint}>
      <Keyboard size={17} className={styles.keyboard} />
      <span className={styles.desktop}>{hint}</span>
      <span className={styles.touch}>{display.phase === 'idle' ? t.touch : hint}</span>
    </span>
  </button>
}
