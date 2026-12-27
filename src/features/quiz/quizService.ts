// 系解通 · 刷题会话服务：创建会话、提交作答（判分 + 题目状态 + 复习排程 + 答题记录 + 会话保存）
// 界面层（答题页、错题本、复习流程）都通过这里读写，保证"刷题 ↔ 知识 ↔ 复习计划"联动一致。
import type { Question } from '../../content/types'
import { getQuestion } from '../../content'
import { applyResultToState, describeAnswer, gradeQuestion, type GradeResult, type UserAnswer } from '../../lib/quizLogic'
import { applyAnswer, applyRating, createSchedule } from '../../lib/scheduler'
import { toDateKey } from '../../lib/dates'
import type { QuizSessionRecord, ScheduleRecord, SelfRating } from '../../db/schema'
import * as repo from '../../db/repositories'

/** 会话里保存的作答草稿 / 结果 */
export interface StoredAnswer {
  /** 单选/多选：选项字母 */
  selected?: string[]
  /** 判断：true 对 / false 错 */
  judge?: boolean
  /** 填空/名解/简答：输入的文字 */
  text?: string
  /** 客观题：是否已提交（提交后显示解析） */
  submitted?: boolean
  /** 判分结果；主观题为 null */
  correct?: boolean | null
  /** 主观题自评 */
  selfRating?: SelfRating
  /** 填空：命中 / 漏掉的关键词 */
  keywordHit?: string[]
  keywordMiss?: string[]
  /** 填空自测：会（直接看答案）/ 不会（看答案并加入错题本） */
  selfReport?: 'know' | 'unknown'
}

export function getStoredAnswer(session: QuizSessionRecord, questionId: string): StoredAnswer {
  return (session.answers[questionId] as StoredAnswer | undefined) ?? {}
}

/** 把草稿转成判分函数需要的作答形态 */
export function buildUserAnswer(q: Question, draft: StoredAnswer): UserAnswer | null {
  if (q.type === 'single' || q.type === 'multiple') {
    return draft.selected ? { kind: 'choice', selected: draft.selected } : null
  }
  if (q.type === 'judge') return typeof draft.judge === 'boolean' ? { kind: 'judge', value: draft.judge } : null
  return { kind: 'text', value: draft.text ?? '' }
}

function newSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

/** 新建练习会话（保存到 quizSessions，用于续答） */
export async function createQuizSession(opts: {
  mode: string
  title: string
  questions: Question[]
  timeLimitSec?: number
  now?: number
}): Promise<QuizSessionRecord> {
  const now = opts.now ?? Date.now()
  const rec: QuizSessionRecord = {
    id: newSessionId(),
    mode: opts.mode,
    title: opts.title,
    questionIds: opts.questions.map((q) => q.id),
    answers: {},
    index: 0,
    startedAt: now,
    updatedAt: now,
    timeLimitSec: opts.timeLimitSec,
  }
  return repo.saveQuizSession(rec)
}

/** 保存草稿（不判分、不显示对错）：做题过程中选择/填写的答案，用于交卷和续答 */
export async function saveDraftAnswer(
  session: QuizSessionRecord,
  questionId: string,
  draft: StoredAnswer,
  now = Date.now(),
): Promise<QuizSessionRecord> {
  const prev = getStoredAnswer(session, questionId)
  const merged: StoredAnswer = { ...prev, ...draft }
  const stored: StoredAnswer = {
    selected: merged.selected,
    judge: merged.judge,
    text: merged.text,
  }
  const next: QuizSessionRecord = { ...session, answers: { ...session.answers, [questionId]: stored }, updatedAt: now }
  return repo.saveQuizSession(next)
}

/** 保存当前题号（切题时调用） */
export async function saveSessionIndex(session: QuizSessionRecord, index: number): Promise<QuizSessionRecord> {
  const next: QuizSessionRecord = { ...session, index, updatedAt: Date.now() }
  return repo.saveQuizSession(next)
}

/** 最近一次未完成的练习（按 updatedAt 取最新）；没有返回 null */
export async function getLatestUnfinishedSession(): Promise<QuizSessionRecord | null> {
  const all = await repo.getAllQuizSessions()
  if (all.length === 0) return null
  return all.sort((a, b) => b.updatedAt - a.updatedAt)[0]
}

/**
 * 客观题提交：判分 → 更新题目状态（掌握度/错题本）→ 更新复习排程（答错入排程、答对推进）→ 记答题记录 → 存会话
 */
export async function submitObjective(
  session: QuizSessionRecord,
  q: Question,
  draft: StoredAnswer,
  durationMs: number,
  now = Date.now(),
  opts: { forceCorrect?: boolean; selfReport?: 'know' | 'unknown' } = {},
): Promise<{ session: QuizSessionRecord; result: GradeResult }> {
  // 填空题「会 / 不会」自测：不输入直接按自测结果判（会=对，不会=错→进错题本）
  const result: GradeResult =
    opts.forceCorrect !== undefined
      ? { autoGraded: true, correct: opts.forceCorrect, correctDisplay: describeAnswer(q) }
      : gradeQuestion(q, buildUserAnswer(q, draft))
  const today = toDateKey(now)
  const settings = await repo.getSettings()

  const state = (await repo.getQuestionState(q.id)) ?? repo.defaultQuestionState(q.id)
  await repo.updateQuestionState(q.id, applyResultToState(state, { correct: result.correct }, now))

  const rec = await repo.getSchedule('question', q.id)
  const nextSched = applyAnswer(rec, q.id, result.correct === true, today, settings.examDate, now)
  if (nextSched) await repo.saveSchedule(nextSched)

  const attemptSelected = q.type === 'judge' ? (typeof draft.judge === 'boolean' ? draft.judge : null) : (draft.selected ?? null)
  await repo.addAttempt({
    questionId: q.id,
    mode: session.mode,
    selected: attemptSelected,
    textAnswer: draft.text,
    correct: result.correct,
    durationMs,
    at: now,
    date: today,
  })

  const stored: StoredAnswer = {
    ...draft,
    submitted: true,
    correct: result.correct,
    keywordHit: result.keywordHit,
    keywordMiss: result.keywordMiss,
    ...(opts.selfReport ? { selfReport: opts.selfReport } : {}),
  }
  const nextSession: QuizSessionRecord = { ...session, answers: { ...session.answers, [q.id]: stored }, updatedAt: now }
  await repo.saveQuizSession(nextSession)
  return { session: nextSession, result }
}

/** 主观题（名解/简答）：记下用户写的文字并"翻开答案"，等待自评 */
export async function revealSubjectiveAnswer(session: QuizSessionRecord, q: Question, draft: StoredAnswer, now = Date.now()): Promise<QuizSessionRecord> {
  const prev = getStoredAnswer(session, q.id)
  const stored: StoredAnswer = { ...prev, ...draft, submitted: true, correct: null }
  const nextSession: QuizSessionRecord = { ...session, answers: { ...session.answers, [q.id]: stored }, updatedAt: now }
  await repo.saveQuizSession(nextSession)
  return nextSession
}

/**
 * 主观题三档自评的核心：更新题目状态 → 更新复习排程（有排程按三档推进；没有排程时 模糊/忘了 会新建，记得 不入排程）→ 记答题记录
 * 不碰会话（交卷后的结果页、复习流程都直接用它）
 */
export async function recordSubjectiveRating(
  q: Question,
  rating: SelfRating,
  mode: string,
  textAnswer: string | undefined,
  durationMs: number,
  now = Date.now(),
): Promise<void> {
  const today = toDateKey(now)
  const settings = await repo.getSettings()

  const state = (await repo.getQuestionState(q.id)) ?? repo.defaultQuestionState(q.id)
  await repo.updateQuestionState(q.id, applyResultToState(state, { correct: null, selfRating: rating }, now))

  const rec = await repo.getSchedule('question', q.id)
  let nextSched: ScheduleRecord | null = null
  if (rec) {
    nextSched = applyRating(rec, rating, today, settings.examDate, { now })
  } else if (rating !== 'remember') {
    const created = createSchedule('question', q.id, today, settings.examDate, now)
    nextSched = { ...created, lapses: rating === 'forgot' ? 1 : 0, lastRating: rating, lastReviewAt: today }
  }
  if (nextSched) await repo.saveSchedule(nextSched)

  await repo.addAttempt({
    questionId: q.id,
    mode,
    selected: null,
    textAnswer,
    correct: null,
    selfRating: rating,
    durationMs,
    at: now,
    date: today,
  })
}

/** 主观题三档自评（会话内）：记录自评并保存会话 */
export async function rateSubjective(
  session: QuizSessionRecord,
  q: Question,
  rating: SelfRating,
  durationMs: number,
  now = Date.now(),
): Promise<QuizSessionRecord> {
  const draft = getStoredAnswer(session, q.id)
  await recordSubjectiveRating(q, rating, session.mode, draft.text, durationMs, now)
  const stored: StoredAnswer = { ...draft, submitted: true, correct: null, selfRating: rating }
  const nextSession: QuizSessionRecord = { ...session, answers: { ...session.answers, [q.id]: stored }, updatedAt: now }
  await repo.saveQuizSession(nextSession)
  return nextSession
}

/**
 * 交卷：把整套题统一判分并落库。
 * - 客观题：作答了的才判分（更新状态/错题本/排程/答题记录）；没作答的跳过（记为未答，不算错、不进错题本）
 * - 主观题：写了字的标记为已提交（结果页可自评）；没写的保持未作答
 * 返回更新后的会话（结果页用内存里的这份数据展示），调用方随后删除 quizSessions 里的会话记录。
 */
export async function finalizeQuiz(session: QuizSessionRecord, now = Date.now()): Promise<QuizSessionRecord> {
  let cur = session
  const perQDuration = Math.max(0, Math.round((now - session.startedAt) / Math.max(1, session.questionIds.length)))
  for (const qid of session.questionIds) {
    const q = getQuestion(qid)
    if (!q) continue
    const draft = getStoredAnswer(cur, qid)
    if (draft.submitted) continue
    if (q.type === 'term' || q.type === 'short') {
      if ((draft.text ?? '').trim().length > 0) {
        cur = await revealSubjectiveAnswer(cur, q, { text: draft.text }, now)
      }
      continue
    }
    const hasAnswer =
      q.type === 'single' || q.type === 'multiple'
        ? (draft.selected?.length ?? 0) > 0
        : q.type === 'judge'
          ? typeof draft.judge === 'boolean'
          : (draft.text ?? '').trim().length > 0
    if (!hasAnswer) continue
    const { session: next } = await submitObjective(cur, q, draft, perQDuration, now)
    cur = next
  }
  return repo.saveQuizSession(cur)
}

export interface SessionSummary {
  total: number
  /** 客观题答对 / 答错数 */
  right: number
  wrong: number
  /** 主观题自评统计 */
  remember: number
  fuzzy: number
  forgot: number
  /** 还没作答的题数 */
  unanswered: number
}

/** 统计一组练习的结果（用于完成页） */
export function summarizeSession(session: QuizSessionRecord): SessionSummary {
  const s: SessionSummary = { total: session.questionIds.length, right: 0, wrong: 0, remember: 0, fuzzy: 0, forgot: 0, unanswered: 0 }
  for (const qid of session.questionIds) {
    const a = getStoredAnswer(session, qid)
    if (a.correct === true) s.right += 1
    else if (a.correct === false) s.wrong += 1
    else if (a.selfRating === 'remember') s.remember += 1
    else if (a.selfRating === 'fuzzy') s.fuzzy += 1
    else if (a.selfRating === 'forgot') s.forgot += 1
    else s.unanswered += 1
  }
  return s
}
