// 系解通 · 复习计划页（2026-12-28 补齐）
// 让同学看到：今天到期什么、未来 7 天每天要复习什么、还有多少知识卡没进计划、每日上限设置
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CalendarDays, ListChecks, Play, Settings, Sparkles } from 'lucide-react'
import { Button, Card, Pill, TopBar, toast } from '../components/ui'
import { TEXTBOOK_CARDS, getCard, getQuestion } from '../content'
import type { KnowledgeCard, Question } from '../content/types'
import * as repo from '../db/repositories'
import type { ScheduleRecord, SettingsRecord } from '../db/schema'
import { addDays, diffDays, toDateKey } from '../lib/dates'
import { planDaily } from '../lib/scheduler'
import { createQuizSession } from '../features/quiz/quizService'
import { openOrCreateDailySession } from '../features/quiz/dailyPractice'

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function fmtDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return `${m}月${day}日 ${WEEK[new Date(y, m - 1, day).getDay()]}`
}

interface DayPlan {
  date: string
  label: string
  cards: KnowledgeCard[]
  questions: Question[]
}

export default function PlanPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<SettingsRecord | null>(null)
  const [today, setToday] = useState('')
  const [dueCards, setDueCards] = useState<KnowledgeCard[]>([])
  const [dueQuestions, setDueQuestions] = useState<Question[]>([])
  const [doneToday, setDoneToday] = useState(0)
  const [overdue, setOverdue] = useState(0)
  const [deferred, setDeferred] = useState(0)
  const [upcoming, setUpcoming] = useState<DayPlan[]>([])
  const [unscheduledCards, setUnscheduledCards] = useState<KnowledgeCard[]>([])
  const [totalScheduledCards, setTotalScheduledCards] = useState(0)
  const [totalScheduledQuestions, setTotalScheduledQuestions] = useState(0)

  const load = useCallback(async () => {
    const t = toDateKey()
    const s = await repo.getSettings()
    const schedules: ScheduleRecord[] = await repo.getAllSchedules()
    const dueAll = schedules.filter((x) => x.nextReviewAt <= t)
    const plan = planDaily(dueAll, s.dailyReviewLimit)

    const cards: KnowledgeCard[] = []
    const qs: Question[] = []
    for (const sc of plan.today) {
      if (sc.kind === 'card') {
        const c = getCard(sc.refId)
        if (c) cards.push(c)
      } else {
        const q = getQuestion(sc.refId)
        if (q) qs.push(q)
      }
    }

    // 未来 6 天（明天起）每天要复习的知识卡 / 错题
    const days: DayPlan[] = []
    for (let i = 1; i <= 6; i++) {
      const d = addDays(t, i)
      const dc: KnowledgeCard[] = []
      const dq: Question[] = []
      for (const sc of schedules) {
        if (sc.nextReviewAt !== d) continue
        if (sc.kind === 'card') {
          const c = getCard(sc.refId)
          if (c) dc.push(c)
        } else {
          const q = getQuestion(sc.refId)
          if (q) dq.push(q)
        }
      }
      days.push({ date: d, label: i === 1 ? '明天' : i === 2 ? '后天' : `周${'日一二三四五六'[new Date(d + 'T00:00:00').getDay()]}`, cards: dc, questions: dq })
    }

    const cardScheduled = new Set(schedules.filter((sc) => sc.kind === 'card').map((sc) => sc.refId))
    const unscheduled = TEXTBOOK_CARDS.filter((c) => !cardScheduled.has(c.id))

    setSettings(s)
    setToday(t)
    setDueCards(cards)
    setDueQuestions(qs)
    setDoneToday(schedules.filter((sc) => sc.lastReviewAt === t).length)
    setOverdue(schedules.filter((sc) => sc.nextReviewAt < t).length)
    setDeferred(plan.deferred.length)
    setUpcoming(days)
    setUnscheduledCards(unscheduled)
    setTotalScheduledCards(schedules.filter((sc) => sc.kind === 'card').length)
    setTotalScheduledQuestions(schedules.filter((sc) => sc.kind === 'question').length)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function startCardReview() {
    navigate('/review')
  }

  async function startQuestionReview() {
    if (dueQuestions.length === 0) return
    const s = await createQuizSession({ mode: 'review', title: '今日复习 · 到期错题', questions: dueQuestions })
    navigate(`/quiz/session/${s.id}`)
  }

  async function startDailyPractice() {
    const res = await openOrCreateDailySession()
    if (!res) {
      toast('题库暂时没有题目')
      return
    }
    toast(
      res.plan.dueCount > 0
        ? `每日一练：到期错题 ${res.plan.dueCount} 道 + 新题/薄弱题 ${res.plan.newCount} 道`
        : `每日一练：${res.plan.total} 道题（新题/薄弱题为主）`,
    )
    navigate(`/quiz/session/${res.session.id}`)
  }

  if (loading || !settings) {
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
        <TopBar title="复习计划" onBack={() => navigate('/today')} />
        <p className="py-10 text-center text-sm text-ink-3">加载中…</p>
      </div>
    )
  }

  const daysLeft = settings.examDate ? diffDays(today, settings.examDate) : null
  const totalDue = dueCards.length + dueQuestions.length

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title="复习计划" onBack={() => navigate('/today')} />

      {/* 规则与设置摘要 */}
      <Card className="mb-4">
        <div className="flex items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lavender/50 text-ink">
            <CalendarDays size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-ink">按遗忘曲线帮你排的复习表</p>
            <p className="text-xs text-ink-2">
              学完后第 1 / 2 / 4 / 7 / 15 / 30 天复习；自评「记得」间隔变长、「模糊」减半、「忘了」明天重记
            </p>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Pill tone="neutral">每日复习上限 {settings.dailyReviewLimit} 项</Pill>
          <Pill tone="neutral">每日新学上限 {settings.dailyNewLimit} 张</Pill>
          {daysLeft !== null && (
            <Pill tone={daysLeft <= 7 ? 'pink' : 'neutral'}>
              {daysLeft > 0 ? `距考试 ${daysLeft} 天（间隔自动收紧）` : daysLeft === 0 ? '今天考试' : `考试已过 ${-daysLeft} 天`}
            </Pill>
          )}
        </div>
        <Link to="/settings" className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary">
          <Settings size={13} /> 修改每日上限 / 考试日期
        </Link>
      </Card>

      {/* 今日 */}
      <section className="mb-4">
        <h2 className="mb-2 text-base font-bold text-ink">今天 · {fmtDate(today)}</h2>
        <Card>
          {totalDue === 0 ? (
            <p className="text-sm text-ink-2">
              {doneToday > 0 ? `今天的到期复习已全部完成（已复习 ${doneToday} 项）🎉` : '今天没有到期复习，可以学新卡或做每日一练'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-mint/50 px-3 py-2.5">
                  <p className="text-xs text-ink-2">到期知识卡</p>
                  <p className="text-lg font-bold text-ink">{dueCards.length} 张</p>
                </div>
                <div className="rounded-2xl bg-coral/40 px-3 py-2.5">
                  <p className="text-xs text-ink-2">到期错题</p>
                  <p className="text-lg font-bold text-ink">{dueQuestions.length} 道</p>
                </div>
              </div>
              {(overdue > 0 || deferred > 0 || doneToday > 0) && (
                <p className="mt-2 text-xs leading-relaxed text-ink-3">
                  {overdue > 0 ? `其中含之前没复习完的 ${overdue} 项（已优先排到前面）；` : ''}
                  {doneToday > 0 ? `今天已完成 ${doneToday} 项；` : ''}
                  {deferred > 0 ? `还有 ${deferred} 项超出每日上限（${settings.dailyReviewLimit} 项），已顺延到明天。` : ''}
                </p>
              )}
              <div className="mt-3 grid gap-2">
                {dueCards.length > 0 && (
                  <Button block onClick={startCardReview}>
                    <BookOpen size={17} /> 开始翻卡复习（{dueCards.length} 张）
                  </Button>
                )}
                {dueQuestions.length > 0 && (
                  <Button block variant={dueCards.length > 0 ? 'secondary' : 'primary'} onClick={startQuestionReview}>
                    <ListChecks size={17} /> 复习到期错题（{dueQuestions.length} 道）
                  </Button>
                )}
              </div>
            </>
          )}
        </Card>
      </section>

      {/* 每日一练 */}
      <section className="mb-4">
        <Card accent="lavender">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <Sparkles size={16} className="text-primary" /> 每日一练
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-2">
                每天固定 20 题：到期错题优先 + 没练过的新题 / 掌握度低的题补足；当天没做完可续答
              </p>
            </div>
            <Button size="sm" className="shrink-0" onClick={() => void startDailyPractice()}>
              <Play size={15} /> 开始
            </Button>
          </div>
        </Card>
      </section>

      {/* 未来 6 天 */}
      <section className="mb-4">
        <h2 className="mb-2 text-base font-bold text-ink">未来 6 天安排</h2>
        <Card className="!p-0">
          <ul>
            {upcoming.map((d) => {
              const total = d.cards.length + d.questions.length
              return (
                <li key={d.date} className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 last:border-b-0">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {d.label}
                      <span className="ml-1.5 text-xs font-normal text-ink-3">{d.date.slice(5).replace('-', '/')}</span>
                    </p>
                    {total > 0 && (
                      <p className="mt-0.5 truncate text-xs text-ink-2">
                        {d.cards.length > 0 ? d.cards.slice(0, 2).map((c) => c.title).join('、') + (d.cards.length > 2 ? ` 等 ${d.cards.length} 张卡` : '') : ''}
                        {d.cards.length > 0 && d.questions.length > 0 ? '；' : ''}
                        {d.questions.length > 0 ? `${d.questions.length} 道错题` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {d.cards.length > 0 && <Pill tone="mint">{d.cards.length} 张卡</Pill>}
                    {d.questions.length > 0 && <Pill tone="coral">{d.questions.length} 道题</Pill>}
                    {total === 0 && <span className="text-xs text-ink-3">无安排</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-3">
          已有 {totalScheduledCards} 张知识卡、{totalScheduledQuestions} 道错题进入遗忘曲线计划；每天复习完后下次日期会自动更新。
        </p>
      </section>

      {/* 还没进入计划的知识卡 */}
      <section className="mb-4">
        <h2 className="mb-2 text-base font-bold text-ink">还没学的新知识卡</h2>
        {unscheduledCards.length === 0 ? (
          <Card>
            <p className="text-sm text-ink-2">全部 {TEXTBOOK_CARDS.length} 张教材知识卡都已进入复习计划 🎉</p>
          </Card>
        ) : (
          <Card>
            <p className="text-sm text-ink-2">
              还有 <span className="font-bold text-ink">{unscheduledCards.length}</span> 张知识卡没进计划（今日建议新学 {Math.min(unscheduledCards.length, settings.dailyNewLimit)} 张）。
              点开今天建议的新卡会自动排进复习计划，明天开始按遗忘曲线复习。
            </p>
            <div className="mt-2.5 grid gap-2">
              {unscheduledCards.slice(0, Math.max(1, settings.dailyNewLimit)).map((c) => (
                <Link
                  key={c.id}
                  to={`/knowledge/card/${c.id}?new=1`}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-bg px-3.5 py-2.5 transition-colors active:bg-line/50"
                >
                  <span className="min-w-0 truncate text-sm font-medium text-ink">{c.title}</span>
                  <span className="shrink-0 text-xs font-semibold text-primary">去学 →</span>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </section>
    </div>
  )
}
