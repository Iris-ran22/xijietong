import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookMarked, BookOpen, CalendarHeart, Check, ChevronRight, ListChecks, Play, Sparkles, Timer } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import { BottomSheet, Button, Card, Pill, ProgressRing, toast } from '../components/ui'
import { getChapter, getSection } from '../content'
import * as repo from '../db/repositories'
import { useTodayData } from '../features/today/useTodayData'
import { createQuizSession } from '../features/quiz/quizService'
import { openOrCreateDailySession } from '../features/quiz/dailyPractice'

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

// 今日首页：问候 + 考试倒计时 + 今日进度环 + 今日任务（到期知识卡 / 到期错题）+ 打卡 + 番茄钟 + 每日口诀
export default function TodayPage() {
  const navigate = useNavigate()
  const { data, reload } = useTodayData()
  const [examSheet, setExamSheet] = useState(false)
  const [examInput, setExamInput] = useState('')

  if (!data) {
    return (
      <>
        <PageHeader title="今日" />
        <p className="py-10 text-center text-sm text-ink-3">加载中…</p>
      </>
    )
  }

  const {
    settings,
    today,
    daysLeft,
    dueCards,
    dueQuestions,
    deferredCount,
    doneToday,
    remainingDue,
    mnemonicCard,
    checkin,
    streak,
    focusMinutes,
    questionCount,
    canAutoCheckin,
  } = data

  const totalTasks = doneToday + remainingDue
  const progress = totalTasks > 0 ? doneToday / totalTasks : 0

  const hour = new Date().getHours()
  const greet = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'
  const [y, m, d] = today.split('-').map(Number)
  const week = WEEK[new Date(y, m - 1, d).getDay()]

  async function startQuestionReview() {
    if (dueQuestions.length === 0) return
    const s = await createQuizSession({
      mode: 'review',
      title: '今日复习 · 到期错题',
      questions: dueQuestions.map((x) => x.q),
    })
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
        : `每日一练：${res.plan.total} 道（新题/薄弱题为主）`,
    )
    navigate(`/quiz/session/${res.session.id}`)
  }

  async function handleCheckinClick() {
    if (checkin) {
      toast('今天已经打过卡啦')
      return
    }
    if (canAutoCheckin) {
      await repo.saveCheckin({ date: today, minutes: focusMinutes, questionCount, pomodoroCount: 0, auto: true, sealedAt: Date.now() })
      toast('打卡成功！今天也坚持下来了', 'success')
      await reload()
      return
    }
    if (totalTasks === 0) {
      toast(`还差一点：学习满 ${settings.checkinGoalMinutes} 分钟即可自动打卡（当前 ${focusMinutes} 分钟）`)
    } else {
      toast(`还差一点：完成今天的 ${remainingDue} 项到期复习，或学习满 ${settings.checkinGoalMinutes} 分钟`)
    }
  }

  async function saveExamDate(v: string) {
    await repo.updateSettings({ examDate: v || undefined })
    setExamSheet(false)
    toast(v ? '考试日期已保存' : '已清除考试日期')
    await reload()
  }

  return (
    <>
      <PageHeader title="今日" subtitle={`${m}月${d}日 ${week}`} />

      {/* 问候 + 考试倒计时 + 今日进度 */}
      <section className="mb-4 rounded-[20px] bg-gradient-to-br from-mint via-mint/60 to-sky p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold text-ink">
              {greet}，{settings.nickname}
            </p>
            <button
              type="button"
              onClick={() => {
                setExamInput(settings.examDate ?? '')
                setExamSheet(true)
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1.5 text-xs font-semibold text-ink active:scale-[0.97]"
            >
              <CalendarHeart size={14} className="text-primary" />
              {daysLeft === null
                ? '设置考试日期'
                : daysLeft > 0
                  ? `距考试还有 ${daysLeft} 天`
                  : daysLeft === 0
                    ? '今天考试，加油！'
                    : `考试已过 ${-daysLeft} 天`}
            </button>
            <p className="mt-2 text-xs text-ink/70">
              今日已刷 {questionCount} 题 · 专注 {focusMinutes} 分钟
            </p>
          </div>
          <ProgressRing value={progress} size={88} stroke={9} track="rgba(255,255,255,0.65)">
            <span className="text-lg leading-tight font-bold text-ink">{totalTasks > 0 ? `${doneToday}/${totalTasks}` : '—'}</span>
            <span className="text-[10px] text-ink-2">今日复习</span>
          </ProgressRing>
        </div>
      </section>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
        <div className="min-w-0">
      {/* 今日任务 */}
      <section className="mb-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            今日任务
            {totalTasks > 0 && <span className="ml-2 text-xs font-normal text-ink-3">已复习 {doneToday}/{totalTasks} 项</span>}
          </h2>
          <Link to="/plan" className="shrink-0 text-xs font-semibold text-primary active:opacity-70">
            复习计划 · 未来 7 天 →
          </Link>
        </div>

        {totalTasks === 0 ? (
          <Card className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-xl">🌱</span>
            <div>
              <p className="font-semibold text-ink">今天没有到期复习</p>
              <p className="text-[13px] text-ink-2">可以先学一张新知识卡，或去刷一组题</p>
            </div>
          </Card>
        ) : (
          <div className="grid gap-3">
            {remainingDue === 0 && doneToday > 0 && (
              <Card className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-xl">🎉</span>
                <div>
                  <p className="font-semibold text-ink">今天的复习全部完成！</p>
                  <p className="text-[13px] text-ink-2">已复习 {doneToday} 项，明天继续按遗忘曲线来</p>
                </div>
              </Card>
            )}
            {dueCards.length > 0 && (
              <Card className="!p-0">
                <div className="border-b border-line px-4 py-2.5">
                  <p className="text-xs font-bold text-ink-2">到期知识卡 · {dueCards.length} 张</p>
                </div>
                <ul>
                  {dueCards.map(({ card, schedule }) => {
                    const ch = getChapter(card.chapter)
                    const sec = getSection(card.chapter, card.section)
                    return (
                      <li key={card.id} className="border-b border-line last:border-b-0">
                        <Link to={`/knowledge/card/${card.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-line/40">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint/70 text-ink">
                            <BookOpen size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-ink">{card.title}</span>
                            <span className="block text-xs text-ink-2">
                              {ch?.title}
                              {sec ? ` · ${sec.title}` : ''} · 第 {schedule.stage + 1} 档复习
                              {schedule.lapses > 0 ? ` · 忘过 ${schedule.lapses} 次` : ''}
                            </span>
                          </span>
                          <ChevronRight size={16} className="shrink-0 text-ink-3" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                <div className="border-t border-line p-3">
                  <Button block onClick={() => navigate('/review')}>
                    <BookOpen size={17} /> 开始翻卡复习（{dueCards.length} 张）
                  </Button>
                </div>
              </Card>
            )}

            {dueQuestions.length > 0 && (
              <Card accent="coral">
                <p className="text-xs font-bold text-ink-2">到期错题 · {dueQuestions.length} 道</p>
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink">{dueQuestions[0].q.stem}</p>
                {dueQuestions.length > 1 && <p className="mt-0.5 text-xs text-ink-3">等共 {dueQuestions.length} 道…</p>}
                <Button block className="mt-3" onClick={startQuestionReview}>
                  <ListChecks size={17} /> 开始复习错题（{dueQuestions.length} 道）
                </Button>
                <p className="mt-1.5 text-center text-[11px] text-ink-3">做完交卷后统一看答案和解析</p>
              </Card>
            )}

            {deferredCount > 0 && (
              <p className="rounded-2xl bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
                还有 {deferredCount} 项超出每日复习上限（{settings.dailyReviewLimit} 项），已顺延到明天。
              </p>
            )}
          </div>
        )}
      </section>

      {/* 每日一练：到期错题 + 新题/薄弱题，每天固定 20 题 */}
      <section className="mb-4">
        <Card accent="lavender">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lavender/50 text-ink">
                <ListChecks size={19} />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-ink">每日一练</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-2">到期错题 + 没练过的新题/薄弱题，每天固定 20 题</p>
              </div>
            </div>
            <Button size="sm" className="shrink-0" onClick={() => void startDailyPractice()}>
              <Play size={15} /> 开始
            </Button>
          </div>
        </Card>
      </section>

      {/* 考前重点串讲 · 重点题库（老师划的重点） */}
      <section className="mb-4">
        <Link to="/keypoints" className="block">
          <Card accent="coral">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-coral/60 text-ink">
                  <BookMarked size={19} />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
                    考前重点串讲 <Pill tone="coral">重点题库</Pill>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-2">
                    老师串讲录音 + 重点清单：按老师讲的顺序整理名解、简答、客观题，点开背重点、练原题
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-ink-3" />
            </div>
          </Card>
        </Link>
      </section>

        </div>
        <div className="min-w-0">
      {/* 打卡 + 番茄钟 */}
      <section className="mb-4 grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center rounded-[20px] bg-surface p-4 text-center shadow-[var(--shadow-card)]">
          {checkin ? (
            <>
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-[var(--shadow-card)]">
                <Check size={30} strokeWidth={3} />
              </span>
              <p className="mt-2 font-bold text-primary">今日已打卡</p>
              <p className="text-xs text-ink-2">连续打卡 {streak} 天</p>
              <Link to="/checkin" className="mt-1.5 text-[11px] font-semibold text-primary">
                月历 · 徽章 · 日历提醒 →
              </Link>
            </>
          ) : (
            <>
              <span className="flex size-14 items-center justify-center rounded-full bg-pink/70 text-2xl">🔥</span>
              <p className="mt-2 font-bold text-ink">今日打卡</p>
              <p className="text-xs text-ink-2">连续 {streak} 天</p>
              <Button size="sm" className="mt-2" onClick={handleCheckinClick}>
                打卡
              </Button>
              <Link to="/checkin" className="mt-1.5 text-[11px] font-semibold text-primary">
                月历 · 徽章 · 日历提醒 →
              </Link>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => navigate('/pomodoro')}
          className="flex flex-col items-center rounded-[20px] bg-surface p-4 text-center shadow-[var(--shadow-card)] transition-transform active:scale-[0.97]"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-sky/70 text-ink">
            <Timer size={26} />
          </span>
          <p className="mt-2 font-bold text-ink">番茄钟</p>
          <p className="text-xs text-ink-2">今日专注 {focusMinutes} 分钟</p>
          <span className="mt-2 inline-flex h-9 items-center rounded-2xl bg-primary-soft px-4 text-sm font-semibold text-primary">开始专注</span>
        </button>
      </section>

      {/* 每日口诀 */}
      {mnemonicCard && (
        <section className="mb-4">
          <h2 className="mb-2 text-base font-bold text-ink">每日口诀</h2>
          <Link to={`/knowledge/card/${mnemonicCard.id}`} className="block">
            <Card className="!bg-cream/60">
              <div className="mb-1 flex items-center gap-1.5">
                <Sparkles size={15} className="text-warning" />
                <span className="text-xs font-semibold text-warning">今日一句</span>
              </div>
              <p className="text-[17px] leading-loose font-bold tracking-wide text-ink">{mnemonicCard.mnemonic.口诀}</p>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-ink-2">
                <span className="truncate">来自：{mnemonicCard.title}</span>
                <span className="shrink-0 font-semibold text-primary">看逐句解释 →</span>
              </div>
            </Card>
          </Link>
        </section>
      )}

        </div>
      </div>

      {/* 设置考试日期弹层 */}
      <BottomSheet
        open={examSheet}
        onClose={() => setExamSheet(false)}
        title="设置考试日期"
        footer={
          <Button block onClick={() => saveExamDate(examInput)}>
            保存
          </Button>
        }
      >
        <p className="mb-3 text-sm leading-relaxed text-ink-2">
          填上考试日期后，首页显示倒计时；离考试越近，复习间隔会自动收紧。每位使用者填自己的考试日期即可。
        </p>
        <input
          type="date"
          value={examInput}
          onChange={(e) => setExamInput(e.target.value)}
          aria-label="考试日期"
          className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-bg px-4 text-[15px] text-ink outline-none focus:border-primary"
        />
        {settings.examDate && (
          <button
            type="button"
            onClick={() => saveExamDate('')}
            className="mt-3 text-xs text-ink-3 underline-offset-2 active:opacity-70"
          >
            清除考试日期
          </button>
        )}
      </BottomSheet>
    </>
  )
}
