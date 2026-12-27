// 系解通 · 各表的读写封装（界面和算法只通过这里访问数据库）
import { getDB } from './index'
import type {
  AttemptRecord,
  CardStateRecord,
  CheckinRecord,
  MetaRecord,
  PomodoroSessionRecord,
  QuestionStateRecord,
  QuizSessionRecord,
  ScheduleKind,
  ScheduleRecord,
  SettingsRecord,
} from './schema'
import { toDateKey } from '../lib/dates'
import { SETTINGS_KEY } from './schema'

// ───────────────────────── 设置 ─────────────────────────

export { SETTINGS_KEY }

export const DEFAULT_SETTINGS: Omit<SettingsRecord, 'createdAt' | 'updatedAt'> = {
  nickname: '同学',
  dailyNewLimit: 10,
  dailyReviewLimit: 30,
  checkinGoalMinutes: 15,
  reminderTime: '20:00',
  pomodoro: { focusMin: 25, shortBreakMin: 5, longBreakMin: 15, longBreakEvery: 4 },
}

/** 读设置；第一次读时写入默认值 */
export async function getSettings(): Promise<SettingsRecord> {
  const db = await getDB()
  const saved = await db.get('settings', SETTINGS_KEY)
  if (saved) return saved
  const now = Date.now()
  const fresh: SettingsRecord = { ...DEFAULT_SETTINGS, createdAt: now, updatedAt: now }
  await db.put('settings', fresh, SETTINGS_KEY)
  return fresh
}

/** 局部更新设置（pomodoro 做浅合并） */
export async function updateSettings(
  patch: Partial<Omit<SettingsRecord, 'createdAt' | 'updatedAt'>>,
): Promise<SettingsRecord> {
  const cur = await getSettings()
  const next: SettingsRecord = {
    ...cur,
    ...patch,
    pomodoro: { ...cur.pomodoro, ...(patch.pomodoro ?? {}) },
    createdAt: cur.createdAt,
    updatedAt: Date.now(),
  }
  const db = await getDB()
  await db.put('settings', next, SETTINGS_KEY)
  return next
}

// ───────────────────────── 答题记录 attempts ─────────────────────────

export type NewAttempt = Omit<AttemptRecord, 'id' | 'date'> & { date?: string }

export async function addAttempt(input: NewAttempt): Promise<number> {
  const db = await getDB()
  const rec: AttemptRecord = { ...input, date: input.date ?? toDateKey(input.at) }
  return db.add('attempts', rec)
}

export async function getAttemptsByQuestion(questionId: string): Promise<AttemptRecord[]> {
  const db = await getDB()
  return db.getAllFromIndex('attempts', 'byQuestionId', questionId)
}

export async function getAttemptsByDate(date: string): Promise<AttemptRecord[]> {
  const db = await getDB()
  return db.getAllFromIndex('attempts', 'byDate', date)
}

export async function getAllAttempts(): Promise<AttemptRecord[]> {
  const db = await getDB()
  return db.getAll('attempts')
}

// ───────────────────────── 题目状态 questionState ─────────────────────────

export function defaultQuestionState(questionId: string): QuestionStateRecord {
  return { questionId, mastery: 0, wrongCount: 0, rightStreak: 0, favorite: false, inWrongBook: false }
}

export async function getQuestionState(questionId: string): Promise<QuestionStateRecord | null> {
  const db = await getDB()
  return (await db.get('questionState', questionId)) ?? null
}

/** 局部更新题目状态；不存在时以默认值起底 */
export async function updateQuestionState(
  questionId: string,
  patch: Partial<Omit<QuestionStateRecord, 'questionId'>>,
): Promise<QuestionStateRecord> {
  const db = await getDB()
  const cur = (await db.get('questionState', questionId)) ?? defaultQuestionState(questionId)
  const next: QuestionStateRecord = { ...cur, ...patch, questionId }
  await db.put('questionState', next)
  return next
}

export async function getAllQuestionStates(): Promise<QuestionStateRecord[]> {
  const db = await getDB()
  return db.getAll('questionState')
}

export async function getWrongBook(): Promise<QuestionStateRecord[]> {
  const all = await getAllQuestionStates()
  return all.filter((s) => s.inWrongBook)
}

export async function getFavorites(): Promise<string[]> {
  const all = await getAllQuestionStates()
  return all.filter((s) => s.favorite).map((s) => s.questionId)
}

// ───────────────────────── 知识点卡状态 cardState ─────────────────────────

export function defaultCardState(knowledgeId: string): CardStateRecord {
  return { knowledgeId, mastery: 0, favorite: false }
}

export async function getCardState(knowledgeId: string): Promise<CardStateRecord | null> {
  const db = await getDB()
  return (await db.get('cardState', knowledgeId)) ?? null
}

export async function updateCardState(
  knowledgeId: string,
  patch: Partial<Omit<CardStateRecord, 'knowledgeId'>>,
): Promise<CardStateRecord> {
  const db = await getDB()
  const cur = (await db.get('cardState', knowledgeId)) ?? defaultCardState(knowledgeId)
  const next: CardStateRecord = { ...cur, ...patch, knowledgeId }
  await db.put('cardState', next)
  return next
}

export async function getAllCardStates(): Promise<CardStateRecord[]> {
  const db = await getDB()
  return db.getAll('cardState')
}

// ───────────────────────── 复习排程 schedules ─────────────────────────

export const scheduleKey = (kind: ScheduleKind, refId: string) => `${kind}:${refId}`

export async function getSchedule(kind: ScheduleKind, refId: string): Promise<ScheduleRecord | null> {
  const db = await getDB()
  return (await db.get('schedules', scheduleKey(kind, refId))) ?? null
}

/** 新建或覆盖一条排程（key 由 kind+refId 自动生成） */
export async function saveSchedule(
  rec: Omit<ScheduleRecord, 'key' | 'updatedAt'> & { updatedAt?: number },
): Promise<ScheduleRecord> {
  const db = await getDB()
  const full: ScheduleRecord = {
    ...rec,
    key: scheduleKey(rec.kind, rec.refId),
    updatedAt: rec.updatedAt ?? Date.now(),
  }
  await db.put('schedules', full)
  return full
}

export async function deleteSchedule(kind: ScheduleKind, refId: string): Promise<void> {
  const db = await getDB()
  await db.delete('schedules', scheduleKey(kind, refId))
}

/** 到期排程：nextReviewAt <= today（按索引取，结果按日期升序） */
export async function getDueSchedules(today: string): Promise<ScheduleRecord[]> {
  const db = await getDB()
  return db.getAllFromIndex('schedules', 'byNextReviewAt', IDBKeyRange.upperBound(today))
}

export async function getAllSchedules(): Promise<ScheduleRecord[]> {
  const db = await getDB()
  return db.getAll('schedules')
}

// ───────────────────────── 打卡 checkins ─────────────────────────

export async function getCheckin(date: string): Promise<CheckinRecord | null> {
  const db = await getDB()
  return (await db.get('checkins', date)) ?? null
}

export async function saveCheckin(rec: CheckinRecord): Promise<CheckinRecord> {
  const db = await getDB()
  await db.put('checkins', rec)
  return rec
}

/** 区间打卡记录（含首尾） */
export async function getCheckinsInRange(from: string, to: string): Promise<CheckinRecord[]> {
  const db = await getDB()
  return db.getAll('checkins', IDBKeyRange.bound(from, to))
}

export async function getAllCheckins(): Promise<CheckinRecord[]> {
  const db = await getDB()
  return db.getAll('checkins')
}

// ───────────────────────── 番茄钟 pomodoroSessions ─────────────────────────

export type NewPomodoro = Omit<PomodoroSessionRecord, 'id' | 'date'> & { date?: string }

export async function addPomodoroSession(input: NewPomodoro): Promise<number> {
  const db = await getDB()
  const rec: PomodoroSessionRecord = { ...input, date: input.date ?? toDateKey(input.startedAt) }
  return db.add('pomodoroSessions', rec)
}

export async function getPomodoroByDate(date: string): Promise<PomodoroSessionRecord[]> {
  const db = await getDB()
  return db.getAllFromIndex('pomodoroSessions', 'byDate', date)
}

export async function getPomodoroInRange(from: string, to: string): Promise<PomodoroSessionRecord[]> {
  const all = await getAllPomodoro()
  return all.filter((s) => s.date >= from && s.date <= to)
}

export async function getAllPomodoro(): Promise<PomodoroSessionRecord[]> {
  const db = await getDB()
  return db.getAll('pomodoroSessions')
}

// ───────────────────────── 练习会话 quizSessions ─────────────────────────

export async function getQuizSession(id: string): Promise<QuizSessionRecord | null> {
  const db = await getDB()
  return (await db.get('quizSessions', id)) ?? null
}

export async function saveQuizSession(rec: QuizSessionRecord): Promise<QuizSessionRecord> {
  const db = await getDB()
  await db.put('quizSessions', rec)
  return rec
}

export async function deleteQuizSession(id: string): Promise<void> {
  const db = await getDB()
  await db.delete('quizSessions', id)
}

export async function getAllQuizSessions(): Promise<QuizSessionRecord[]> {
  const db = await getDB()
  return db.getAll('quizSessions')
}

// ───────────────────────── 杂项 meta ─────────────────────────

export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB()
  const rec: MetaRecord | undefined = await db.get('meta', key)
  return rec?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB()
  await db.put('meta', { key, value })
}
