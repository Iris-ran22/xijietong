import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellRing, Check, ChevronLeft, ChevronRight, Download, Medal } from 'lucide-react'
import { Button, Card, TopBar, toast } from '../components/ui'
import * as repo from '../db/repositories'
import type { CheckinRecord, SettingsRecord } from '../db/schema'
import { BADGES, computeStreak, earnedBadges, longestStreak, nextBadge, shouldAutoCheckin } from '../lib/checkin'
import { addDays, toDateKey } from '../lib/dates'
import { ICS_FILENAME, buildDailyReminderIcs } from '../lib/ics'

const WEEK_HEAD = ['日', '一', '二', '三', '四', '五', '六']
const BADGE_TONES = [
  'bg-cream/80 text-ink',
  'bg-pink/60 text-ink',
  'bg-mint/70 text-ink',
  'bg-sky/60 text-ink',
  'bg-lavender/50 text-ink',
  'bg-coral/60 text-ink',
]
const pad = (n: number) => String(n).padStart(2, '0')

// 打卡页：连续打卡与盖章、月历、徽章墙、日历提醒导出（.ics）
export default function CheckinPage() {
  const navigate = useNavigate()
  const now = new Date()
  const today = toDateKey(now)

  const [settings, setSettings] = useState<SettingsRecord | null>(null)
  const [allDates, setAllDates] = useState<string[]>([])
  const [todayCheckin, setTodayCheckin] = useState<CheckinRecord | null>(null)
  const [canAuto, setCanAuto] = useState(false)
  const [hint, setHint] = useState('')
  const [focusMinutes, setFocusMinutes] = useState(0)
  const [questionCount, setQuestionCount] = useState(0)
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth()) // 0..11
  const [monthMap, setMonthMap] = useState<Record<string, CheckinRecord>>({})
  const [justSealed, setJustSealed] = useState(false)
  const [reminderTime, setReminderTime] = useState('20:00')
  const [showGuide, setShowGuide] = useState(false)

  const loadSummary = useCallback(async () => {
    const t = toDateKey()
    const [s, checkins, ck, pomos, attempts, scheds] = await Promise.all([
      repo.getSettings(),
      repo.getAllCheckins(),
      repo.getCheckin(t),
      repo.getPomodoroByDate(t),
      repo.getAttemptsByDate(t),
      repo.getAllSchedules(),
    ])
    setSettings(s)
    setReminderTime(s.reminderTime)
    setAllDates(checkins.map((c) => c.date))
    setTodayCheckin(ck)
    const focus = pomos.filter((p) => p.kind === 'focus' && p.completed).reduce((a, p) => a + p.minutes, 0)
    const doneToday = scheds.filter((x) => x.lastReviewAt === t).length
    const remaining = scheds.filter((x) => x.nextReviewAt <= t).length
    setFocusMinutes(focus)
    setQuestionCount(attempts.length)
    setCanAuto(
      shouldAutoCheckin({
        minutes: focus,
        goalMinutes: s.checkinGoalMinutes,
        reviewDueTotal: doneToday + remaining,
        reviewDoneCount: doneToday,
      }),
    )
    setHint(
      remaining > 0
        ? `完成今天的 ${remaining} 项到期复习，或学习满 ${s.checkinGoalMinutes} 分钟`
        : `学习满 ${s.checkinGoalMinutes} 分钟即可自动打卡`,
    )
  }, [])

  const loadMonth = useCallback(async (y: number, m: number) => {
    const days = new Date(y, m + 1, 0).getDate()
    const list = await repo.getCheckinsInRange(`${y}-${pad(m + 1)}-01`, `${y}-${pad(m + 1)}-${pad(days)}`)
    const map: Record<string, CheckinRecord> = {}
    for (const c of list) map[c.date] = c
    setMonthMap(map)
  }, [])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  useEffect(() => {
    void loadMonth(viewYear, viewMonth)
  }, [viewYear, viewMonth, loadMonth])

  const streak = computeStreak(allDates, today)
  const best = longestStreak(allDates)
  const earned = earnedBadges(best)
  const next = nextBadge(streak)

  async function handleSeal() {
    if (todayCheckin) {
      toast('今天已经打过卡啦')
      return
    }
    if (!canAuto) {
      toast(`还差一点：${hint}`)
      return
    }
    await repo.saveCheckin({ date: today, minutes: focusMinutes, questionCount, pomodoroCount: 0, auto: true, sealedAt: Date.now() })
    setJustSealed(true)
    toast('打卡成功！', 'success')
    await loadSummary()
    await loadMonth(viewYear, viewMonth)
  }

  async function saveReminderTime(v: string) {
    setReminderTime(v)
    await repo.updateSettings({ reminderTime: v })
  }

  function exportIcs() {
    const examDate = settings?.examDate
    let untilDate: string | undefined
    if (examDate) {
      const u = addDays(examDate, -1)
      if (u >= today) untilDate = u
    }
    const text = buildDailyReminderIcs({ time: reminderTime, startDate: today, untilDate })
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = ICS_FILENAME
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('已生成日历文件，打开后选"添加到日历"即可')
  }

  const firstDow = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth()
  const monthChecked = Object.keys(monthMap).length

  function shift(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
      <TopBar title="打卡" onBack={() => navigate('/today')} />

      {/* 连续打卡 + 印章 / 打卡按钮 */}
      <Card className="mb-4 !rounded-[24px] !p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-ink-2">连续打卡</p>
            <p className="text-4xl leading-tight font-bold text-primary">
              {streak}
              <span className="ml-1 text-base font-semibold text-ink">天</span>
            </p>
            <p className="mt-1 text-xs text-ink-2">
              最长连续 {best} 天 · 累计打卡 {allDates.length} 天
            </p>
          </div>

          {todayCheckin ? (
            <div className={justSealed ? 'animate-[stamp_450ms_cubic-bezier(0.2,0.9,0.3,1.25)]' : ''}>
              <div className="flex size-28 -rotate-6 flex-col items-center justify-center rounded-full border-4 border-primary bg-primary-soft text-primary shadow-[var(--shadow-card)]">
                <Check size={26} strokeWidth={3} />
                <span className="text-lg leading-tight font-bold">已打卡</span>
                <span className="text-[10px]">{today}</span>
              </div>
            </div>
          ) : (
            <div className="flex shrink-0 flex-col items-center gap-2">
              <span className="flex size-16 items-center justify-center rounded-full bg-pink/70 text-3xl">🔥</span>
              <Button size="sm" onClick={handleSeal}>
                今日打卡
              </Button>
            </div>
          )}
        </div>
        {!todayCheckin && (
          <p className="mt-3 rounded-2xl bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
            打卡条件：{hint}。{canAuto ? '你已经满足条件，点「今日打卡」盖章吧！' : ''}
          </p>
        )}
      </Card>

      {/* 月历 */}
      <Card className="mb-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="上个月"
            onClick={() => shift(-1)}
            className="flex size-9 items-center justify-center rounded-full text-ink-2 active:bg-line/60"
          >
            <ChevronLeft size={20} />
          </button>
          <p className="font-bold text-ink">
            {viewYear} 年 {viewMonth + 1} 月
            <span className="ml-1.5 text-xs font-normal text-ink-3">已打卡 {monthChecked} 天</span>
          </p>
          <button
            type="button"
            aria-label="下个月"
            onClick={() => shift(1)}
            className="flex size-9 items-center justify-center rounded-full text-ink-2 active:bg-line/60"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEK_HEAD.map((w) => (
            <div key={w} className="pb-1 text-[11px] text-ink-3">
              {w}
            </div>
          ))}
          {Array.from({ length: firstDow }, (_, i) => (
            <div key={`blank-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1
            const key = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`
            const checked = !!monthMap[key]
            const isToday = key === today
            const future = key > today
            let cls = 'text-ink-2'
            if (checked) cls = 'bg-primary font-bold text-white shadow-[var(--shadow-card)]'
            else if (isToday) cls = 'bg-surface font-bold text-primary ring-2 ring-primary'
            else if (future) cls = 'text-ink-3/60'
            return (
              <div
                key={key}
                aria-label={checked ? `${key} 已打卡` : key}
                className={`mx-auto flex size-9 items-center justify-center rounded-full text-sm ${cls}`}
              >
                {day}
              </div>
            )
          })}
        </div>
        <p className="mt-2.5 text-center text-[11px] text-ink-3">绿色圆点 = 已打卡 · 蓝边圆圈 = 今天{isCurrentMonth ? '' : ' · 正在看其他月份'}</p>
      </Card>

      {/* 徽章墙 */}
      <Card className="mb-4">
        <div className="mb-3 flex items-center gap-1.5">
          <Medal size={16} className="text-primary" />
          <h2 className="text-sm font-bold text-ink">打卡徽章</h2>
          <span className="ml-auto text-xs text-ink-3">
            {next ? `距「连续 ${next} 天」还差 ${Math.max(0, next - streak)} 天` : '全部徽章已点亮'}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {BADGES.map((b, i) => {
            const got = earned.includes(b)
            return (
              <div
                key={b}
                className={`flex flex-col items-center rounded-2xl px-2 py-3 ${
                  got ? BADGE_TONES[i % BADGE_TONES.length] : 'border border-dashed border-line bg-bg text-ink-3'
                }`}
              >
                <span className="text-2xl">{got ? '🏅' : '🔒'}</span>
                <span className={`mt-1 text-sm font-bold ${got ? 'text-ink' : 'text-ink-3'}`}>连续 {b} 天</span>
                <span className="text-[10px] text-ink-2">{got ? '已获得' : '未获得'}</span>
              </div>
            )
          })}
        </div>
      </Card>

      {/* 日历提醒 */}
      <Card className="mb-4">
        <div className="mb-1 flex items-center gap-1.5">
          <BellRing size={16} className="text-primary" />
          <h2 className="text-sm font-bold text-ink">每天定时提醒（手机日历）</h2>
        </div>
        <p className="text-xs leading-relaxed text-ink-2">
          设一个时间，一键生成日历文件导入手机日历：到点手机会提醒你打开系解通复习。
          {settings?.examDate ? `会一直提醒到考前一天（${addDays(settings.examDate, -1)}）。` : '还没设置考试日期时，提醒会一直重复。'}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <label className="text-sm text-ink-2" htmlFor="reminder-time">
            提醒时间
          </label>
          <input
            id="reminder-time"
            type="time"
            value={reminderTime}
            onChange={(e) => void saveReminderTime(e.target.value)}
            className="h-10 rounded-2xl border-[1.5px] border-line bg-bg px-3 text-[15px] text-ink outline-none focus:border-primary"
          />
        </div>
        <Button block className="mt-3" onClick={exportIcs}>
          <Download size={17} /> 导出每天 {reminderTime} 的日历提醒
        </Button>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="mt-2 text-xs font-semibold text-primary"
        >
          {showGuide ? '收起导入步骤' : '怎么导入到手机日历？看步骤'}
        </button>
        {showGuide && (
          <div className="mt-2 grid gap-2 rounded-2xl bg-bg p-3 text-xs leading-relaxed text-ink-2">
            <p>
              <span className="font-bold text-ink">安卓手机：</span>
              点上面的导出按钮 → 下载完成后点开文件（或在"文件管理 → 下载"里点开）→ 选择用"日历"打开 → 保存。之后每天到点日历会提醒你。
            </p>
            <p>
              <span className="font-bold text-ink">iPhone：</span>
              用 Safari 点导出 → 弹出下载确认点"下载" → 点地址栏旁的"下载"按钮找到文件并点开 → 点"添加全部"到日历。
            </p>
            <p>提醒只保存在你自己的手机日历里，不上传任何数据；想取消时到日历 App 里删掉"系解通"的提醒即可。</p>
          </div>
        )}
      </Card>
    </div>
  )
}
