import { Button } from '@base-ui/react/button'
import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Box, Check, Copy, Download, FolderPlus, Globe2, History, Layers3, RefreshCw, Settings2, Timer as TimerIcon, Trophy, Upload, X } from 'lucide-react'
import { liveQuery } from 'dexie'
import { SelectField } from '../components/SelectField'
import { RecordCelebration } from '../features/timer/RecordCelebration'
import { Timer } from '../features/timer/Timer'
import { TimerGuide } from '../features/timer/TimerGuide'
import { formatResult, formatTime, type Penalty } from '../features/timer/clock'
import { average, best, type PersonalRecord, type Solve } from '../features/solves/stats'
import { db, exportTraining, importTraining, INITIAL_SESSION, readTraining, savePracticeSolve, type Session } from '../features/solves/storage'
import { SolveList } from '../features/solves/SolveList'
import { copy, type Language } from './strings'
import { Dialog } from './Dialog'
import styles from './App.module.css'

const Preview = lazy(() => import('../features/scramble/ScramblePreview'))
const defaultLanguage = (): Language => navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
const preference = (key: string) => localStorage.getItem('cubepace.' + key)
const setPreference = (key: string, value: string) => localStorage.setItem('cubepace.' + key, value)
const languages = [{ value: 'zh', label: '简体中文' }, { value: 'en', label: 'English' }] as const

export function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = preference('language')
    return saved === 'zh' || saved === 'en' ? saved : defaultLanguage()
  })
  const t = copy[language]
  const [inspection, setInspection] = useState(() => preference('inspection') === 'true')
  const [sessionId, setSessionId] = useState(() => preference('session') ?? INITIAL_SESSION)
  const [sessions, setSessions] = useState<Session[]>([])
  const [solves, setSolves] = useState<Solve[]>([])
  const [storage, setStorage] = useState<'pending' | 'ready' | 'error'>('pending')
  const [page, setPage] = useState<'practice' | 'history'>('practice')
  const [modal, setModal] = useState<'settings' | 'session' | 'preview' | Solve | null>(null)
  const [scramble, setScramble] = useState('')
  const [scrambleState, setScrambleState] = useState<'pending' | 'ready' | 'error'>('pending')
  const [guideSeen, setGuideSeen] = useState(() => preference('timerGuideSeen') === 'true')
  const [active, setActive] = useState(false)
  const [pendingSolve, setPendingSolve] = useState<Solve | null>(null)
  const [celebration, setCelebration] = useState<{ id: string; records: PersonalRecord[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ message: string; undo?: () => void } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const sessionNameInput = useRef<HTMLInputElement>(null)
  const modalBusy = useRef(false)

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
    document.title = language === 'zh' ? '魔方节拍 · CubePace' : 'CubePace · Speedcubing timer'
    setPreference('language', language)
  }, [language])
  useEffect(() => {
    const subscription = liveQuery(readTraining).subscribe({
      next(training) {
        setSessions(training.sessions)
        setSolves(training.solves)
        setStorage('ready')
      },
      error: () => setStorage('error'),
    })
    void nextScramble()
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!notice || notice.undo) return
    const timeout = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    if (!celebration) return
    const timeout = window.setTimeout(() => setCelebration(null), 3600)
    return () => window.clearTimeout(timeout)
  }, [celebration])

  async function nextScramble() {
    setScrambleState('pending')
    try {
      const { randomScrambleForEvent } = await import('cubing/scramble')
      setScramble((await randomScrambleForEvent('333')).toString())
      setScrambleState('ready')
    } catch {
      setScrambleState('error')
    }
  }

  const session = sessions.find((item) => item.id === sessionId) ?? sessions[0]
  const currentSolves = solves.filter((solve) => solve.sessionId === session?.id)
  const latest = currentSolves[0]
  const sessionName = session?.name || t.defaultSession
  const showValue = (value: number | null) => value === null ? '—' : Number.isFinite(value) ? formatTime(value) : 'DNF'
  const selectionLocked = active || saving || Boolean(pendingSolve)
  const timerEnabled = scrambleState === 'ready' && storage === 'ready' && !pendingSolve
  const hasSolves = solves.length > 0
  const showGuide = timerEnabled && !selectionLocked && !guideSeen && !hasSolves

  useEffect(() => {
    if (hasSolves && !guideSeen) setGuideSeen(true)
    if (hasSolves || guideSeen) setPreference('timerGuideSeen', 'true')
  }, [guideSeen, hasSolves])

  function selectSession(id: string) {
    setCelebration(null)
    setSessionId(id)
    setPreference('session', id)
  }

  async function saveSolve(solve: Solve) {
    setSaving(true)
    setPendingSolve(solve)
    try {
      const records = await savePracticeSolve(solve)
      if (records.length) setCelebration({ id: solve.id, records })
      setSolves((items) => [solve, ...items.filter((item) => item.id !== solve.id)].sort((a, b) => b.createdAt - a.createdAt))
      setPendingSolve(null)
      void nextScramble()
    } catch {
      setNotice({ message: t.saveError })
    } finally {
      setSaving(false)
    }
  }

  async function readBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    try {
      await importTraining(await file.text())
      setModal(null)
      setNotice({ message: t.imported })
    } catch {
      setNotice({ message: t.error })
    }
  }

  async function downloadBackup() {
    try {
      const file = new Blob([await exportTraining()], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = 'cubepace-' + new Date().toISOString().slice(0, 10) + '.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice({ message: t.exported })
    } catch {
      setNotice({ message: t.error })
    }
  }

  async function editSolve(action: () => Promise<unknown>, deleted?: Solve) {
    if (modalBusy.current) return
    modalBusy.current = true
    try {
      await action()
      setModal(null)
      if (deleted) setNotice({
        message: t.deleted,
        undo: () => {
          void db.solves.put(deleted).then(() => setNotice(null)).catch(() => setNotice({ message: t.error }))
        },
      })
    } catch {
      setNotice({ message: t.error })
    } finally {
      modalBusy.current = false
    }
  }

  return <div className={styles.shell}>
    <header className={styles.top}>
      <div className={styles.topInner}>
        <Button type="button" className={styles.brand} onClick={() => setPage('practice')} disabled={selectionLocked} aria-label="CubePace">
          <span className={styles.mark}><Box size={23} strokeWidth={1.9} /></span>
          <span>CubePace</span>
        </Button>
        <nav className={styles.nav} aria-label={t.practice}>
          <Button type="button" aria-current={page === 'practice' ? 'page' : undefined} disabled={selectionLocked && page !== 'practice'} onClick={() => setPage('practice')}>
            <TimerIcon size={17} /> {t.practice}
          </Button>
          <Button type="button" aria-current={page === 'history' ? 'page' : undefined} disabled={selectionLocked} onClick={() => { setCelebration(null); setPage('history') }}>
            <History size={17} /> {t.history}
          </Button>
        </nav>
        <Button className={styles.icon} aria-label={t.settings} title={t.settings} disabled={selectionLocked} onClick={() => setModal('settings')}><Settings2 size={21} /></Button>
      </div>
    </header>

    <main className={page === 'practice' ? styles.main : styles.historyPage}>
      <div className={styles.heading}>
        <h1 className={page === 'practice' ? styles.visuallyHidden : undefined}>{page === 'practice' ? t.practice : t.history}</h1>
        <div className={styles.sessions}>
          <SelectField label={t.session} value={session?.id ?? null} onChange={selectSession}
            items={sessions.map((item) => ({ value: item.id, label: item.name || t.defaultSession }))}
            icon={Layers3} className={styles.sessionSelect} disabled={selectionLocked || storage !== 'ready'} />
          <Button className={styles.icon} aria-label={t.newSession} title={t.newSession} disabled={selectionLocked || storage !== 'ready'} onClick={() => setModal('session')}><FolderPlus size={19} /></Button>
        </div>
      </div>
      {storage === 'error' && <p className={styles.error} role="alert">{t.loadError}</p>}
      <div className={page === 'practice' ? styles.workspace : undefined}>
        {page === 'practice' && <div className={styles.practice}>
          <section className={styles.scramble} aria-label={t.scramble}>
            <div className={styles.scrambleHead}>
              <h2>{t.scramble}</h2>
              <span className={styles.event}>3×3</span>
            </div>
            <p data-testid="scramble" className={styles.moves} aria-busy={scrambleState === 'pending'}>
              {scrambleState === 'error' ? t.scrambleError : scramble || t.generating}
            </p>
            <div className={styles.scrambleAction}>
              <Button className={styles.icon} aria-label={t.preview} title={t.preview} disabled={selectionLocked || scrambleState !== 'ready'} onClick={() => setModal('preview')}><Box size={18} /></Button>
              <Button className={styles.icon} aria-label={t.copy} title={t.copy} disabled={!scramble} onClick={() => {
                void navigator.clipboard.writeText(scramble).then(() => setNotice({ message: t.copied })).catch(() => setNotice({ message: t.copyError }))
              }}><Copy size={17} /></Button>
              <Button className={styles.icon} aria-label={t.next} title={t.next} disabled={selectionLocked || scrambleState === 'pending'} onClick={() => void nextScramble()}><RefreshCw size={18} /></Button>
            </div>
          </section>
          <div className={styles.timerArea}>
            <Timer key={session?.id} enabled={timerEnabled} showGuide={showGuide}
              t={t} inspection={inspection} last={pendingSolve ?? latest} onActivity={(isActive) => {
                setActive(isActive)
                if (isActive) setCelebration(null)
              }} onSolve={(ms, penalty) => {
                if (!session) return
                void saveSolve({ id: crypto.randomUUID(), sessionId: session.id, ms, penalty, scramble, createdAt: Date.now() })
              }}
            />
            {showGuide && <TimerGuide t={t} onDismiss={() => setGuideSeen(true)} />}
            {celebration && <RecordCelebration key={celebration.id} records={celebration.records} t={t} />}
          </div>
          {pendingSolve && !saving && <div className={styles.error} role="alert">
            {t.saveError} <Button className={styles.secondary} onClick={() => void saveSolve(pendingSolve)}>{t.retry}</Button>
          </div>}
        </div>}
        <aside className={styles.solves} aria-label={sessionName}>
          <section className={styles.stats} aria-label={t.result}>
            <div><span><Layers3 size={16} /> {t.total}</span><strong>{currentSolves.length}</strong></div>
            <div><span><Trophy size={16} /> {t.best}</span><strong>{showValue(best(currentSolves))}</strong></div>
            <div><span>ao5</span><strong title={t.ao5}>{showValue(average(currentSolves, 5))}</strong></div>
            <div><span>ao12</span><strong title={t.ao12}>{showValue(average(currentSolves, 12))}</strong></div>
          </section>
          <SolveList solves={currentSolves} t={t} language={language} all={page === 'history'} showAll={() => { if (!selectionLocked) { setCelebration(null); setPage('history') } }}
            edit={(solve) => { if (!selectionLocked) setModal(solve) }} />
        </aside>
      </div>
    </main>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={(event) => void readBackup(event)} />
    {modal === 'preview' && <Dialog title={t.preview} closeLabel={t.close} close={() => setModal(null)}>
      <div className={styles.cube}><Suspense fallback={null}><Preview scramble={scramble} /></Suspense></div>
      <p className={styles.detailScramble}>{scramble}</p>
    </Dialog>}
    {modal === 'settings' && <Dialog title={t.settings} closeLabel={t.close} close={() => setModal(null)}>
      <div className={styles.setting}><span><Globe2 size={18} /> {t.language}</span>
        <SelectField label={t.language} value={language} items={languages} onChange={setLanguage} />
      </div>
      <label className={styles.setting}>
        <span>{t.inspection}<small>{t.inspectionDetail}</small></span>
        <input type="checkbox" checked={inspection} onChange={(event) => {
          setInspection(event.target.checked)
          setPreference('inspection', String(event.target.checked))
        }} />
      </label>
      <div className={styles.data}><h3>{t.data}</h3><p>{t.dataHint}</p>
        <div className={styles.actions}>
          <Button className={styles.secondary} disabled={storage !== 'ready'} onClick={() => input.current?.click()}><Upload size={17} /> {t.import}</Button>
          <Button className={styles.secondary} disabled={storage !== 'ready'} onClick={() => void downloadBackup()}><Download size={17} /> {t.export}</Button>
        </div>
      </div>
    </Dialog>}
    {modal === 'session' && <Dialog title={t.newSession} closeLabel={t.close} close={() => setModal(null)} initialFocus={sessionNameInput}>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault()
        const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
        if (!name || modalBusy.current) return
        const item = { id: crypto.randomUUID(), name, createdAt: Date.now() }
        void editSolve(async () => { await db.sessions.add(item); selectSession(item.id) })
      }}>
        <label>{t.sessionName}<input ref={sessionNameInput} name="name" required maxLength={60} /></label>
        <Button type="submit" className={styles.primary}>{t.create}</Button>
      </form>
    </Dialog>}
    {modal && typeof modal === 'object' && <Dialog title={t.edit} closeLabel={t.close} close={() => setModal(null)}>
      <strong className={styles.result}>{formatResult(modal.ms, modal.penalty)}</strong>
      <p className={styles.detailScramble}>{modal.scramble}</p>
      <div className={styles.actions}>
        {(['none', '+2', 'DNF'] as const).map((penalty) => <Button key={penalty} aria-pressed={penalty === modal.penalty}
          className={styles.secondary} onClick={() => void editSolve(() => db.solves.update(modal.id, { penalty }))}>
          {penalty === 'none' ? t.valid : penalty}
        </Button>)}
        <Button className={styles.danger} onClick={() => void editSolve(() => db.solves.delete(modal.id), modal)}>{t.delete}</Button>
      </div>
    </Dialog>}
    {notice && <div className={styles.toast} role="status"><Check size={17} /> {notice.message}
      {notice.undo && <Button onClick={notice.undo}>{t.undo}</Button>}
      <Button aria-label={t.close} onClick={() => setNotice(null)}><X size={16} /></Button>
    </div>}
  </div>
}
