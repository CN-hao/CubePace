import { Button } from '@base-ui/react/button'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowDown, ArrowUp, BarChart3, Box, Check, Copy, Download, Eye, EyeOff, FolderPlus, Globe2, History, Layers3, RefreshCw, Settings2, Timer as TimerIcon, Upload, X } from 'lucide-react'
import { liveQuery } from 'dexie'
import { SelectField } from '../components/SelectField'
import { ScramblePanel, ScramblePreviewSlot } from '../features/scramble/ScramblePanel'
import { RecordCelebration } from '../features/timer/RecordCelebration'
import { Timer } from '../features/timer/Timer'
import { TimerGuide } from '../features/timer/TimerGuide'
import { formatResult, type Penalty } from '../features/timer/clock'
import type { PersonalRecord, Solve } from '../features/solves/stats'
import { db, exportTraining, importTraining, INITIAL_SESSION, readTraining, savePracticeSolve, type Session } from '../features/solves/storage'
import { SolveList } from '../features/solves/SolveList'
import { SolveSummary } from '../features/solves/SolveSummary'
import { copy, type Language } from './strings'
import { Dialog } from './Dialog'
import { AppLayout } from './layout/AppLayout'
import practiceStyles from './layout/PracticeLayout.module.css'
import styles from './App.module.css'

const defaultLanguage = (): Language => navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'
const preference = (key: string) => localStorage.getItem('cubepace.' + key)
const setPreference = (key: string, value: string) => localStorage.setItem('cubepace.' + key, value)
const languages = [{ value: 'zh', label: '简体中文' }, { value: 'en', label: 'English' }] as const
type DashboardToolId = 'metrics' | 'recent'
type DashboardTool = { id: DashboardToolId; enabled: boolean }
const defaultDashboardTools: DashboardTool[] = [{ id: 'metrics', enabled: true }, { id: 'recent', enabled: true }]

function readDashboardTools(): DashboardTool[] {
  try {
    const saved = JSON.parse(preference('dashboardTools') ?? 'null') as unknown
    if (!Array.isArray(saved)) return defaultDashboardTools
    const known = saved.filter((item): item is DashboardTool => item && typeof item === 'object'
      && ((item as DashboardTool).id === 'metrics' || (item as DashboardTool).id === 'recent')
      && typeof (item as DashboardTool).enabled === 'boolean')
    return [...known, ...defaultDashboardTools.filter((item) => !known.some((savedItem) => savedItem.id === item.id))]
  } catch {
    return defaultDashboardTools
  }
}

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
  const [modal, setModal] = useState<'settings' | 'session' | Solve | null>(null)
  const [scramble, setScramble] = useState('')
  const [scrambleState, setScrambleState] = useState<'pending' | 'ready' | 'error'>('pending')
  const [guideSeen, setGuideSeen] = useState(() => preference('timerGuideSeen') === 'true')
  const [active, setActive] = useState(false)
  const [pendingSolve, setPendingSolve] = useState<Solve | null>(null)
  const [celebration, setCelebration] = useState<{ id: string; records: PersonalRecord[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ message: string; undo?: () => void } | null>(null)
  const [dashboardTools, setDashboardTools] = useState<DashboardTool[]>(readDashboardTools)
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
    setPreference('dashboardTools', JSON.stringify(dashboardTools))
  }, [dashboardTools])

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

  function moveDashboardTool(id: DashboardToolId, direction: -1 | 1) {
    setDashboardTools((items) => {
      const index = items.findIndex((item) => item.id === id)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= items.length) return items
      const next = [...items]
      ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
      return next
    })
  }

  function renderScores(compact: boolean) {
    return dashboardTools.filter((tool) => tool.enabled).map((tool) => tool.id === 'metrics'
      ? <SolveSummary key={tool.id} solves={currentSolves} t={t} compact={compact} />
      : <SolveList key={tool.id + session?.id} solves={currentSolves} t={t} language={language} compact={compact}
        showAll={() => { if (!selectionLocked) { setCelebration(null); setPage('history') } }}
        edit={(solve) => { if (!selectionLocked) setModal(solve) }} />)
  }

  return <>
    <AppLayout header={<>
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
        <Button className={`${styles.icon} ${styles.settingsButton}`} aria-label={t.settings} title={t.settings} disabled={selectionLocked} onClick={() => setModal('settings')}><Settings2 size={21} /></Button>
    </>}>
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
      {page === 'practice' ? <div className={practiceStyles.columns}>
        <div className={practiceStyles.practice}>
          <ScramblePanel scramble={scramble} state={scrambleState} t={t} actions={<>
              <Button className={styles.icon} aria-label={t.copy} title={t.copy} disabled={!scramble} onClick={() => {
                void navigator.clipboard.writeText(scramble).then(() => setNotice({ message: t.copied })).catch(() => setNotice({ message: t.copyError }))
              }}><Copy size={17} /></Button>
              <Button className={styles.icon} aria-label={t.next} title={t.next} disabled={selectionLocked || scrambleState === 'pending'} onClick={() => void nextScramble()}><RefreshCw size={18} /></Button>
          </>} />
          <div className={practiceStyles.stage}>
            <div className={practiceStyles.timerArea}>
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
            <div className={practiceStyles.preview}>
              <ScramblePreviewSlot scramble={scrambleState === 'error' ? '' : scramble} label={t.preview} />
            </div>
          </div>
          {pendingSolve && !saving && <div className={styles.error} role="alert">
            {t.saveError} <Button className={styles.secondary} onClick={() => void saveSolve(pendingSolve)}>{t.retry}</Button>
          </div>}
        </div>
        <aside className={practiceStyles.sidebar} aria-label={sessionName}>{renderScores(true)}</aside>
      </div> : <div className={styles.historyTools}>{renderScores(false)}</div>}
    </AppLayout>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={(event) => void readBackup(event)} />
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
      <div className={styles.data}>
        <h3><BarChart3 size={16} /> {t.tools}</h3>
        <div className={styles.toolSettings}>
          {dashboardTools.map((tool, index) => <div className={styles.toolSetting} key={tool.id}>
            <label><input type="checkbox" checked={tool.enabled} onChange={() => setDashboardTools((items) => items.map((item) => item.id === tool.id ? { ...item, enabled: !item.enabled } : item))} />
              {tool.id === 'metrics' ? t.metrics : t.recent}</label>
            <span>
              <Button className={styles.toolAction} aria-label={t.moveUp} title={t.moveUp} disabled={index === 0} onClick={() => moveDashboardTool(tool.id, -1)}><ArrowUp size={15} /></Button>
              <Button className={styles.toolAction} aria-label={t.moveDown} title={t.moveDown} disabled={index === dashboardTools.length - 1} onClick={() => moveDashboardTool(tool.id, 1)}><ArrowDown size={15} /></Button>
              {tool.enabled ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
            </span>
          </div>)}
        </div>
      </div>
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
  </>
}
