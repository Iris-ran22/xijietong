// 今日首页的数据汇总：考试倒计时、到期任务、进度、打卡状态、每日口诀
import { useCallback, useEffect, useState } from 'react'
import { TEXTBOOK_CARDS, getCard, getQuestion } from '../../content'
import type { KnowledgeCard, Question } from '../../content/types'
import * as repo from '../../db/repositories'
import type { CheckinRecord, ScheduleRecord, SettingsRecord } from '../../db/schema'
import { computeStreak, shouldAutoCheckin } from '../../lib/checkin'
import { diffDays, toDateKey } from '../../lib/dates'
import { planDaily } from '../../lib/scheduler'

export interface TodayData {
  today: string
  settings: SettingsRecord
  /** 距考试天数（未设置考试日期为 null；0 = 今天考试；负数 = 已过） */
  daysLeft: number | null
  dueCards: { card: KnowledgeCard; schedule: ScheduleRecord }[]
  dueQuestions: { q: Question; schedule: ScheduleRecord }[]
  /** 超出每日复习上限、顺延到明天的条数 */
  deferredCount: number
  /** 今天已复习（排程 lastReviewAt 是今天）的条数 */
  doneToday: number
  /** 当前仍未完成的到期条数 */
  remainingDue: number
  /** 建议新学：还没有任何排程的知识卡（最多 dailyNewLimit 张） */
  newCards: KnowledgeCard[]
  mnemonicCard: KnowledgeCard | null
  checkin: CheckinRecord | null
  streak: number
  focusMinutes: number
  questionCount: number
  canAutoCheckin: boolean
}

/** 按日期稳定地挑一条口诀（同一天每次打开都一样） */
export function pickMnemonicCard(today: string, cards: KnowledgeCard[] = TEXTBOOK_CARDS): KnowledgeCard | null {
  const pool = cards.filter((c) => c.mnemonic.口诀.trim().length > 0)
  if (pool.length === 0) return null
  let h = 0
  for (const ch of today) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}

export async function loadTodayData(): Promise<TodayData> {
  const today = toDateKey()
  const settings = await repo.getSettings()
  const [schedules, checkin, pomodoros, attempts, allCheckins] = await Promise.all([
    repo.getAllSchedules(),
    repo.getCheckin(today),
    repo.getPomodoroByDate(today),
    repo.getAttemptsByDate(today),
    repo.getAllCheckins(),
  ])

  // 到期排程（nextReviewAt <= 今天）→ 按每日上限切分（错题优先）
  const dueAll = schedules.filter((s) => s.nextReviewAt <= today)
  const plan = planDaily(dueAll, settings.dailyReviewLimit)

  const dueCards: TodayData['dueCards'] = []
  const dueQuestions: TodayData['dueQuestions'] = []
  for (const s of plan.today) {
    if (s.kind === 'card') {
      const card = getCard(s.refId)
      if (card) dueCards.push({ card, schedule: s })
    } else {
      const q = getQuestion(s.refId)
      if (q) dueQuestions.push({ q, schedule: s })
    }
  }

  const doneToday = schedules.filter((s) => s.lastReviewAt === today).length
  const remainingDue = dueAll.length

  // 建议新学：没有任何排程的教材知识卡（不含实验要点 ch8），最多 dailyNewLimit 张
  const scheduledCardIds = new Set(schedules.filter((s) => s.kind === 'card').map((s) => s.refId))
  const newCards = TEXTBOOK_CARDS.filter((c) => !scheduledCardIds.has(c.id)).slice(0, Math.max(0, settings.dailyNewLimit))

  const streak = computeStreak(
    allCheckins.map((c) => c.date),
    today,
  )
  const focusMinutes = pomodoros.filter((p) => p.kind === 'focus' && p.completed).reduce((sum, p) => sum + p.minutes, 0)
  const canAutoCheckin = shouldAutoCheckin({
    minutes: focusMinutes,
    goalMinutes: settings.checkinGoalMinutes,
    reviewDueTotal: doneToday + remainingDue,
    reviewDoneCount: doneToday,
  })
  const daysLeft = settings.examDate ? diffDays(today, settings.examDate) : null

  return {
    today,
    settings,
    daysLeft,
    dueCards,
    dueQuestions,
    deferredCount: plan.deferred.length,
    doneToday,
    remainingDue,
    newCards,
    mnemonicCard: pickMnemonicCard(today),
    checkin,
    streak,
    focusMinutes,
    questionCount: attempts.length,
    canAutoCheckin,
  }
}

/** 组件用：自动加载；页面重新可见/回到前台时自动刷新 */
export function useTodayData() {
  const [data, setData] = useState<TodayData | null>(null)
  const reload = useCallback(async () => {
    setData(await loadTodayData())
  }, [])
  useEffect(() => {
    void reload()
    const refresh = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [reload])
  return { data, reload }
}
