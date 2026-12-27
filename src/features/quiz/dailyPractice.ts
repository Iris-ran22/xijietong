// 系解通 · 每日一练（2026-12-28 补齐）
// 每天固定一组：优先「到期错题」（遗忘曲线排到今天该复习的错题），再用「没练过的新题 / 掌握度低的题」补足到 20 题
// 同一天多次进入题目一致（用日期做种子打乱）；当天没做完的每日一练会直接续答
import { QUIZ_QUESTIONS, getQuestion } from '../../content'
import type { Question } from '../../content/types'
import * as repo from '../../db/repositories'
import type { QuizSessionRecord, SettingsRecord } from '../../db/schema'
import { toDateKey } from '../../lib/dates'
import { planDaily } from '../../lib/scheduler'
import { createQuizSession } from './quizService'

/** 每日一练题量：到期错题全部（不超过上限）+ 新题/薄弱题补足到这个数 */
export const DAILY_PRACTICE_SIZE = 20

export function hashStr(s: string): number {
  let h = 2166136261 >>> 0
  for (const ch of s) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h || 1
}

/** 用固定种子打乱（同一种子结果一致，用于“同一天的每日一练题目固定”） */
export function seededShuffle<T>(list: T[], seed: string): T[] {
  let s = hashStr(seed)
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    const j = s % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface PickDailyInput {
  /** 今天的日期字符串 YYYY-MM-DD（同时作为打乱种子） */
  date: string
  /** 今天到期的错题 id（已按优先级排好：忘过的、档位低的在前） */
  dueIds: string[]
  /** 可选的做题题库（不含实物复习看图题） */
  pool: { id: string }[]
  /** 做过的题 id */
  attempted: Set<string>
  /** 某题当前掌握度 0–3（没记录按 0） */
  masteryOf: (id: string) => number
  /** 目标题量，默认 20 */
  target?: number
}

/** 纯函数：挑出今天每日一练的题目 id 列表（先到期错题，再没练过的新题，再掌握度低的题，最后其余题） */
export function pickDailyQuestionIds(input: PickDailyInput): string[] {
  const target = input.target ?? DAILY_PRACTICE_SIZE
  const valid = new Set(input.pool.map((q) => q.id))
  const picked: string[] = []
  const seen = new Set<string>()
  for (const id of input.dueIds) {
    if (picked.length >= target) break
    if (!valid.has(id) || seen.has(id)) continue
    seen.add(id)
    picked.push(id)
  }
  const rest = seededShuffle(
    input.pool.filter((q) => !seen.has(q.id)),
    input.date,
  )
  const fresh = rest.filter((q) => !input.attempted.has(q.id) || input.masteryOf(q.id) === 0)
  const weak = rest.filter((q) => !fresh.includes(q) && input.masteryOf(q.id) < 2)
  const others = rest.filter((q) => !fresh.includes(q) && !weak.includes(q))
  for (const q of [...fresh, ...weak, ...others]) {
    if (picked.length >= target) break
    picked.push(q.id)
  }
  return picked
}

export interface DailyPracticePlan {
  date: string
  title: string
  dueCount: number
  newCount: number
  total: number
  questions: Question[]
}

export async function buildDailyPractice(now = Date.now()): Promise<DailyPracticePlan> {
  const date = toDateKey(now)
  const settings: SettingsRecord = await repo.getSettings()
  const [schedules, states, attempts] = await Promise.all([
    repo.getAllSchedules(),
    repo.getAllQuestionStates(),
    repo.getAllAttempts(),
  ])
  // 到期错题：遗忘曲线排到今天该复习的题，按每日复习上限切分（错题优先）
  const dueQuestionSchedules = schedules.filter((s) => s.kind === 'question' && s.nextReviewAt <= date)
  const plan = planDaily(dueQuestionSchedules, settings.dailyReviewLimit)
  const dueIds = plan.today.map((s) => s.refId)
  const mastery = new Map(states.map((st) => [st.questionId, st.mastery]))
  const attempted = new Set(attempts.map((a) => a.questionId))
  const ids = pickDailyQuestionIds({
    date,
    dueIds,
    pool: QUIZ_QUESTIONS,
    attempted,
    masteryOf: (id) => mastery.get(id) ?? 0,
    target: DAILY_PRACTICE_SIZE,
  })
  const questions = ids.map((id) => getQuestion(id)).filter((q): q is Question => !!q)
  const dueSet = new Set(dueIds)
  const dueCount = questions.filter((q) => dueSet.has(q.id)).length
  return {
    date,
    title: `每日一练 · ${date}`,
    dueCount,
    newCount: questions.length - dueCount,
    total: questions.length,
    questions,
  }
}

/** 打开或创建今天的每日一练：今天已经建过且还没交卷 → 直接续答；否则新建一套（同一天题目固定） */
export async function openOrCreateDailySession(now = Date.now()): Promise<{ session: QuizSessionRecord; plan: DailyPracticePlan } | null> {
  const plan = await buildDailyPractice(now)
  if (plan.questions.length === 0) return null
  const existing = (await repo.getAllQuizSessions())
    .filter((s) => s.mode === 'daily' && s.title === plan.title)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  if (existing) return { session: existing, plan }
  const session = await createQuizSession({ mode: 'daily', title: plan.title, questions: plan.questions })
  return { session, plan }
}
