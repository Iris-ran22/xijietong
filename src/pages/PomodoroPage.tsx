import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pause, Play, RotateCcw, Settings } from 'lucide-react'
import { BottomSheet, Button, Card, ProgressRing, TopBar, toast } from '../components/ui'
import * as repo from '../db/repositories'
import type { SettingsRecord } from '../db/schema'
import { toDateKey } from '../lib/dates'
import { ensureAudioUnlocked, playChime } from '../lib/sound'

type Phase = 'focus' | 'short' | 'long'
type Pomo = SettingsRecord['pomodoro']

const PHASE_INFO: Record<Phase, { label: string; color: string }> = {
  focus: { label: '专注', color: 'var(--color-primary)' },
  short: { label: '短休息', color: 'var(--color-sky)' },
  long: { label: '长休息', color: 'var(--color-lavender)' },
}

const DEFAULT_POMO: Pomo = { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longBreakEvery: 4 }

interface SavedTimer {
  phase: Phase
  endAt: number
  startedAt: number
  taskLabel?: string
  focusDone?: number
}

function mmss(total: number): string {
  const s = Math.max(0, Math.floor(total))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function durFor(phase: Phase, p: Pomo): number {
  return (phase === 'focus' ? p.focusMin : phase === 'short' ? p.shortBreakMin : p.longBreakMin) * 60
}

function clampInt(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, Math.round(v)))
}

// 番茄钟：专注 / 短休 / 长休，可自定义时长与关联任务；结束提示音 + 通知 + 屏幕常亮；记录写入 pomodoroSessions
export default function PomodoroPage() {
  const navigate = useNavigate()
  const [pomo, setPomo] = useState<Pomo>(DEFAULT_POMO)
  const [phase, setPhase] = useState<Phase>('focus')
  const [running, setRunning] = useState(false)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(DEFAULT_POMO.focusMin * 60)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [taskLabel, setTaskLabel] = useState('')
  const [focusDone, setFocusDone] = useState(0)
  const [todayCount, setTodayCount] = useState(0)
  const [todayMinutes, setTodayMinutes] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draft, setDraft] = useState<Pomo>(DEFAULT_POMO)

  const completedRef = useRef(false)
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null)

  async function acquireWakeLock() {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> }
      }
      if (nav.wakeLock && !wakeLockRef.current) {
        wakeLockRef.current = await nav.wakeLock.request('screen')
      }
    } catch {
      /* 不支持或不允许时忽略 */
    }
  }

  function releaseWakeLock() {
    const w = wakeLockRef.current
    wakeLockRef.current = null
    if (w) void w.release().catch(() => undefined)
  }

  const refreshToday = useCallback(async () => {
    const list = await repo.getPomodoroByDate(toDateKey())
    const focus = list.filter((p) => p.kind === 'focus' && p.completed)
    setTodayCount(focus.length)
    setTodayMinutes(focus.reduce((a, p) => a + p.minutes, 0))
  }, [])

  // 初始化：读设置、恢复上次未结束的计时、今日统计
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const s = await repo.getSettings()
      if (cancelled) return
      const p = s.pomodoro ?? DEFAULT_POMO
      setPomo(p)
      setDraft(p)
      let rem = durFor('focus', p)
      const saved = await repo.getMeta<SavedTimer>('pomodoroTimer')
      const now = Date.now()
      if (saved && saved.endAt > now) {
        setPhase(saved.phase)
        setRunning(true)
        setEndAt(saved.endAt)
        setStartedAt(saved.startedAt)
        setTaskLabel(saved.taskLabel ?? '')
        setFocusDone(saved.focusDone ?? 0)
        rem = Math.max(1, Math.ceil((saved.endAt - now) / 1000))
      } else if (saved) {
        void repo.setMeta('pomodoroTimer', null)
      }
      setRemaining(rem)
      await refreshToday()
    })()
    return () => {
      cancelled = true
      releaseWakeLock()
    }
  }, [refreshToday])

  // 切回前台时重新申请屏幕常亮
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && running) void acquireWakeLock()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [running])

  // 计时：按结束时间戳计算剩余秒数（切后台/锁屏再回来仍准确）
  useEffect(() => {
    if (!running || !endAt) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
      setRemaining(left)
      if (left <= 0 && !completedRef.current) {
        completedRef.current = true
        void handleComplete()
      }
    }
    tick()
    const t = setInterval(tick, 500)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, endAt])

  function notify(title: string, body: string) {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(title, { body })
      }
    } catch {
      /* 不支持通知时忽略 */
    }
  }

  async function askNotifyPermission() {
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        await Notification.requestPermission()
      }
    } catch {
      /* ignore */
    }
  }

  async function handleComplete() {
    const now = Date.now()
    playChime()
    releaseWakeLock()
    setRunning(false)
    setEndAt(null)
    const sAt = startedAt ?? now - durFor(phase, pomo) * 1000

    if (phase === 'focus') {
      await repo.addPomodoroSession({
        kind: 'focus',
        minutes: pomo.focusMin,
        startedAt: sAt,
        endedAt: now,
        completed: true,
        taskLabel: taskLabel.trim() || undefined,
        date: toDateKey(sAt),
      })
      const nextDone = focusDone + 1
      setFocusDone(nextDone)
      await refreshToday()
      const every = Math.max(1, pomo.longBreakEvery)
      const nextPhase: Phase = nextDone % every === 0 ? 'long' : 'short'
      setPhase(nextPhase)
      setRemaining(durFor(nextPhase, pomo))
      setStartedAt(null)
      void repo.setMeta('pomodoroTimer', null)
      toast(nextPhase === 'long' ? '专注完成！来个长休息吧' : '专注完成！休息一下吧', 'success')
      notify('系解通 · 专注完成', nextPhase === 'long' ? '做得好！现在是长休息时间' : '做得好！休息几分钟再继续')
    } else {
      await repo.addPomodoroSession({
        kind: phase === 'short' ? 'shortBreak' : 'longBreak',
        minutes: phase === 'short' ? pomo.shortBreakMin : pomo.longBreakMin,
        startedAt: sAt,
        endedAt: now,
        completed: true,
        date: toDateKey(sAt),
      })
      setPhase('focus')
      setRemaining(durFor('focus', pomo))
      setStartedAt(null)
      void repo.setMeta('pomodoroTimer', null)
      toast('休息结束，继续专注吧', 'success')
      notify('系解通 · 休息结束', '回到专注模式，继续加油')
    }
    completedRef.current = false
  }

  function handleStart() {
    ensureAudioUnlocked()
    void askNotifyPermission()
    const now = Date.now()
    const dur = remaining > 0 ? remaining : durFor(phase, pomo)
    const end = now + dur * 1000
    const start = startedAt ?? now
    completedRef.current = false
    setStartedAt(start)
    setEndAt(end)
    setRunning(true)
    void acquireWakeLock()
    const saved: SavedTimer = { phase, endAt: end, startedAt: start, taskLabel, focusDone }
    void repo.setMeta('pomodoroTimer', saved)
  }

  function pauseTimer() {
    setRunning(false)
    setEndAt(null)
    releaseWakeLock()
    void repo.setMeta('pomodoroTimer', null)
  }

  function resetTimer() {
    completedRef.current = false
    setRunning(false)
    setEndAt(null)
    setStartedAt(null)
    setRemaining(durFor(phase, pomo))
    releaseWakeLock()
    void repo.setMeta('pomodoroTimer', null)
  }

  function switchPhase(p: Phase) {
    if (running) return
    setPhase(p)
    setStartedAt(null)
    setRemaining(durFor(p, pomo))
  }

  async function savePomo() {
    const next: Pomo = {
      focusMin: clampInt(draft.focusMin, 1, 180, pomo.focusMin),
      shortBreakMin: clampInt(draft.shortBreakMin, 1, 60, pomo.shortBreakMin),
      longBreakMin: clampInt(draft.longBreakMin, 1, 120, pomo.longBreakMin),
      longBreakEvery: clampInt(draft.longBreakEvery, 1, 12, pomo.longBreakEvery),
    }
    await repo.updateSettings({ pomodoro: next })
    setPomo(next)
    setDraft(next)
    if (!running) setRemaining(durFor(phase, next))
    setSettingsOpen(false)
    toast('番茄钟设置已保存', 'success')
  }

  const total = durFor(phase, pomo)
  const progress = 1 - remaining / Math.max(1, total)
  const every = Math.max(1, pomo.longBreakEvery)
  const cycleDone = focusDone % every
  const dotted = phase === 'long' && focusDone > 0 && cycleDone === 0 ? every : cycleDone
  const paused = !running && startedAt !== null && remaining < total

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
      <TopBar
        title="番茄钟"
        onBack={() => navigate('/today')}
        right={
          <button
            type="button"
            aria-label="番茄钟设置"
            onClick={() => {
              setDraft(pomo)
              setSettingsOpen(true)
            }}
            className="flex size-9 items-center justify-center rounded-full bg-surface text-ink-2 shadow-[var(--shadow-card)]"
          >
            <Settings size={17} />
          </button>
        }
      />

      {/* 阶段切换 */}
      <div className="mb-3 grid grid-cols-3 gap-2">
        {(['focus', 'short', 'long'] as Phase[]).map((p) => (
          <button
            key={p}
            type="button"
            disabled={running}
            onClick={() => switchPhase(p)}
            className={`h-9 rounded-full text-sm font-semibold transition-colors disabled:opacity-60 ${
              phase === p ? 'bg-primary text-white shadow-[var(--shadow-card)]' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)]'
            }`}
          >
            {p === 'focus' ? `专注 ${pomo.focusMin}分` : p === 'short' ? `短休 ${pomo.shortBreakMin}分` : `长休 ${pomo.longBreakMin}分`}
          </button>
        ))}
      </div>

      {/* 大计时环 */}
      <div className="flex flex-col items-center pt-2">
        <ProgressRing value={progress} size={276} stroke={14} color={PHASE_INFO[phase].color}>
          <span className="text-[52px] leading-none font-bold tracking-tight text-ink tabular-nums">{mmss(remaining)}</span>
          <span className="mt-2 text-sm font-semibold text-ink-2">
            {running ? (phase === 'focus' ? '专注中…' : '休息中…') : paused ? `${PHASE_INFO[phase].label} · 已暂停` : `${PHASE_INFO[phase].label} · 准备开始`}
          </span>
        </ProgressRing>

        {/* 本轮番茄进度 */}
        <div className="mt-4 flex items-center gap-1.5">
          {Array.from({ length: every }, (_, i) => (
            <span key={i} className={`size-2.5 rounded-full ${i < dotted ? 'bg-primary' : 'bg-line'}`} />
          ))}
          <span className="ml-2 text-xs text-ink-2">每 {every} 个番茄长休一次</span>
        </div>
      </div>

      {/* 关联任务 */}
      <div className="mt-4 mb-3">
        <label className="mb-1.5 block text-xs font-semibold text-ink-2" htmlFor="pomo-task">
          这次专注要做什么（选填）
        </label>
        <input
          id="pomo-task"
          value={taskLabel}
          onChange={(e) => setTaskLabel(e.target.value)}
          disabled={running}
          placeholder="如：复习骨学 / 刷运动系统错题"
          className="h-11 w-full rounded-2xl border-[1.5px] border-line bg-surface px-4 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-primary disabled:opacity-70"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {['复习到期知识卡', '复习到期错题', '刷题练题'].map((t) => (
            <button
              key={t}
              type="button"
              disabled={running}
              onClick={() => setTaskLabel(t)}
              className={`rounded-full px-3 py-1 text-xs font-medium disabled:opacity-60 ${
                taskLabel === t ? 'bg-primary-soft text-primary' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* 控制按钮 */}
      <div className="flex items-center gap-3">
        <Button variant="secondary" className="flex-1" disabled={running || (remaining === total && startedAt === null)} onClick={resetTimer}>
          <RotateCcw size={17} /> 重置
        </Button>
        {running ? (
          <Button className="flex-[2]" onClick={pauseTimer}>
            <Pause size={18} /> 暂停
          </Button>
        ) : (
          <Button className="flex-[2]" onClick={handleStart}>
            <Play size={18} /> {paused ? '继续' : phase === 'focus' ? '开始专注' : '开始休息'}
          </Button>
        )}
      </div>

      {/* 今日统计 */}
      <Card className="mt-4 flex items-center justify-around !py-3 text-center">
        <div>
          <p className="text-2xl font-bold text-primary">{todayCount}</p>
          <p className="text-xs text-ink-2">今日番茄</p>
        </div>
        <div className="h-8 w-px bg-line" />
        <div>
          <p className="text-2xl font-bold text-ink">
            {todayMinutes}
            <span className="text-sm font-normal text-ink-2"> 分钟</span>
          </p>
          <p className="text-xs text-ink-2">今日专注</p>
        </div>
      </Card>

      <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-3">
        结束会有提示音和手机通知（首次使用会请求通知权限）；计时中屏幕保持常亮；切到后台或锁屏再回来，时间仍按真实时间计算。完成的专注会记入统计，学习满目标时长还能自动打卡。
      </p>

      {/* 设置弹层 */}
      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="番茄钟设置"
        footer={
          <Button block onClick={savePomo}>
            保存
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <NumField label="专注（分钟）" value={draft.focusMin} onChange={(v) => setDraft({ ...draft, focusMin: v })} />
          <NumField label="短休息（分钟）" value={draft.shortBreakMin} onChange={(v) => setDraft({ ...draft, shortBreakMin: v })} />
          <NumField label="长休息（分钟）" value={draft.longBreakMin} onChange={(v) => setDraft({ ...draft, longBreakMin: v })} />
          <NumField label="每几个番茄长休" value={draft.longBreakEvery} onChange={(v) => setDraft({ ...draft, longBreakEvery: v })} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-ink-3">默认：专注 25 分钟、短休 5 分钟、长休 15 分钟、每 4 个番茄长休一次。修改后点保存；正在计时时新时长从下一轮开始生效。</p>
      </BottomSheet>
    </div>
  )
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ink-2">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        className="h-11 w-full rounded-2xl border-[1.5px] border-line bg-bg px-4 text-[15px] text-ink outline-none focus:border-primary"
      />
    </label>
  )
}
