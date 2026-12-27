// 系解通 · 统计汇总（刷题正确率、按天趋势、各章掌握度、专注时长）
import type { AttemptRecord, PomodoroSessionRecord, QuestionStateRecord } from '../db/schema'
import { addDays } from './dates'

export interface AccuracySummary {
  /** 全部作答次数 */
  total: number
  /** 自动判分的次数（名解/简答不计入正确率） */
  graded: number
  correct: number
  wrong: number
  /** 正确率 0..1；没有可判分的作答时为 null */
  accuracy: number | null
}

/** 正确率汇总（只统计自动判分的作答） */
export function summarizeAttempts(attempts: AttemptRecord[]): AccuracySummary {
  const graded = attempts.filter((a) => a.correct !== null)
  const correct = graded.filter((a) => a.correct === true).length
  return {
    total: attempts.length,
    graded: graded.length,
    correct,
    wrong: graded.length - correct,
    accuracy: graded.length === 0 ? null : correct / graded.length,
  }
}

export interface DailyAccuracy {
  date: string
  graded: number
  correct: number
  /** 当天正确率 0..1；当天没有可判分作答时为 null */
  accuracy: number | null
}

/** 按天统计正确率（from..to 含首尾，缺的天也补上） */
export function dailyAccuracy(attempts: AttemptRecord[], from: string, to: string): DailyAccuracy[] {
  const byDate = new Map<string, AttemptRecord[]>()
  for (const a of attempts) {
    if (a.date < from || a.date > to || a.correct === null) continue
    const arr = byDate.get(a.date)
    if (arr) arr.push(a)
    else byDate.set(a.date, [a])
  }
  const out: DailyAccuracy[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const list = byDate.get(d) ?? []
    const correct = list.filter((a) => a.correct === true).length
    out.push({ date: d, graded: list.length, correct, accuracy: list.length === 0 ? null : correct / list.length })
  }
  return out
}

export interface ChapterMastery {
  chapter: string
  /** 该章做过的题目数 */
  count: number
  /** 平均掌握度 0..3（保留两位小数） */
  avgMastery: number
  /** 累计答错次数 */
  wrong: number
  /** 已掌握（掌握度 ≥ 2）的题目数 */
  mastered: number
}

/** 各章掌握度：把题目状态按章节聚合；chapterOf 里找不到的题目跳过 */
export function chapterMastery(states: QuestionStateRecord[], chapterOf: Record<string, string>): ChapterMastery[] {
  const groups = new Map<string, QuestionStateRecord[]>()
  for (const s of states) {
    const ch = chapterOf[s.questionId]
    if (!ch) continue
    const arr = groups.get(ch)
    if (arr) arr.push(s)
    else groups.set(ch, [s])
  }
  return [...groups.entries()]
    .map(([chapter, list]) => ({
      chapter,
      count: list.length,
      avgMastery: Math.round((list.reduce((s, x) => s + x.mastery, 0) / list.length) * 100) / 100,
      wrong: list.reduce((s, x) => s + x.wrongCount, 0),
      mastered: list.filter((x) => x.mastery >= 2).length,
    }))
    .sort((a, b) => a.chapter.localeCompare(b.chapter))
}

/** 按天统计专注时长（只算已完成的番茄钟专注段） */
export function focusMinutesByDate(pomodoros: PomodoroSessionRecord[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of pomodoros) {
    if (p.kind !== 'focus' || !p.completed) continue
    out[p.date] = (out[p.date] ?? 0) + p.minutes
  }
  return out
}

/** 专注总时长（分钟） */
export function totalFocusMinutes(pomodoros: PomodoroSessionRecord[]): number {
  return Object.values(focusMinutesByDate(pomodoros)).reduce((s, n) => s + n, 0)
}
