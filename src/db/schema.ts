// 系解通 · 本地数据库表结构（IndexedDB）
// 规范见 docs/02-技术方案.md 第四节。改表结构要升 DB_VERSION 并记入开发日志。
import type { DBSchema } from 'idb'

export const DB_NAME = 'xijietong'
export const DB_VERSION = 1
/** settings 表的固定主键 */
export const SETTINGS_KEY = 'app'

/** 掌握度：0 生疏 · 1 熟悉 · 2 掌握 · 3 已牢记 */
export type Mastery = 0 | 1 | 2 | 3
/** 复习排程对象类型：知识点卡片 / 题目 */
export type ScheduleKind = 'card' | 'question'
/** 自评三档：记得 / 模糊 / 忘了 */
export type SelfRating = 'remember' | 'fuzzy' | 'forgot'

/** 设置（表 settings，固定键 'app'） */
export interface SettingsRecord {
  nickname: string
  /** 考试日期 'YYYY-MM-DD'，用户自己填，可为空 */
  examDate?: string
  dailyNewLimit: number
  dailyReviewLimit: number
  /** 打卡目标：当日学习分钟数达到该值自动打卡 */
  checkinGoalMinutes: number
  /** 每天提醒时间 'HH:mm' */
  reminderTime: string
  pomodoro: {
    focusMin: number
    shortBreakMin: number
    longBreakMin: number
    longBreakEvery: number
  }
  createdAt: number
  updatedAt: number
}

/** 答题记录（表 attempts，自增 id，索引 questionId / date） */
export interface AttemptRecord {
  id?: number
  questionId: string
  /** 练习模式：chapter | random | daily | wrong | favorite | mock | review | study */
  mode: string
  /** 选择类作答：选项字母数组（单选/多选）或布尔（判断） */
  selected?: string[] | boolean | null
  /** 文字作答（填空/名解/简答） */
  textAnswer?: string
  /** true 对 / false 错 / null 主观题未自动判分 */
  correct: boolean | null
  /** 主观题自评 */
  selfRating?: SelfRating
  durationMs: number
  /** 时间戳 ms */
  at: number
  /** 本地日期键 'YYYY-MM-DD'（按 at 计算） */
  date: string
}

/** 题目状态（表 questionState，主键 questionId） */
export interface QuestionStateRecord {
  questionId: string
  mastery: Mastery
  wrongCount: number
  rightStreak: number
  favorite: boolean
  inWrongBook: boolean
  lastResult?: 'right' | 'wrong' | 'skip'
  lastAt?: number
}

/** 知识点卡状态（表 cardState，主键 knowledgeId） */
export interface CardStateRecord {
  knowledgeId: string
  mastery: Mastery
  favorite: boolean
  learnedAt?: number
  lastAt?: number
}

/** 复习排程（表 schedules，主键 key = `${kind}:${refId}`，索引 nextReviewAt） */
export interface ScheduleRecord {
  key: string
  kind: ScheduleKind
  refId: string
  /** 档位 0..5，对应间隔 [1,2,4,7,15,30] 天 */
  stage: number
  /** 下次复习日期 'YYYY-MM-DD' */
  nextReviewAt: string
  /** nextReviewAt 当天 00:00 的时间戳，便于排序 */
  dueAt: number
  /** 忘了几次 */
  lapses: number
  lastRating?: SelfRating
  lastReviewAt?: string
  updatedAt: number
}

/** 每日打卡（表 checkins，主键 date） */
export interface CheckinRecord {
  date: string
  minutes: number
  questionCount: number
  pomodoroCount: number
  auto: boolean
  sealedAt?: number
  note?: string
}

/** 番茄钟记录（表 pomodoroSessions，自增 id，索引 date） */
export interface PomodoroSessionRecord {
  id?: number
  kind: 'focus' | 'shortBreak' | 'longBreak'
  minutes: number
  startedAt: number
  endedAt: number
  completed: boolean
  taskLabel?: string
  date: string
}

/** 进行中的练习（表 quizSessions，主键 id；用于退出后续答） */
export interface QuizSessionRecord {
  id: string
  mode: string
  title: string
  questionIds: string[]
  /** 题目 id → 作答内容（结构由判分逻辑定义） */
  answers: Record<string, unknown>
  /** 当前题号（从 0 开始） */
  index: number
  startedAt: number
  updatedAt: number
  timeLimitSec?: number
}

/** 杂项（表 meta，主键 key） */
export interface MetaRecord {
  key: string
  value: unknown
}

export interface XjtDB extends DBSchema {
  settings: { key: string; value: SettingsRecord }
  attempts: {
    key: number
    value: AttemptRecord
    indexes: { byQuestionId: string; byDate: string }
  }
  questionState: { key: string; value: QuestionStateRecord }
  cardState: { key: string; value: CardStateRecord }
  schedules: {
    key: string
    value: ScheduleRecord
    indexes: { byNextReviewAt: string }
  }
  checkins: { key: string; value: CheckinRecord }
  pomodoroSessions: {
    key: number
    value: PomodoroSessionRecord
    indexes: { byDate: string }
  }
  quizSessions: { key: string; value: QuizSessionRecord }
  meta: { key: string; value: MetaRecord }
}

export const STORE_NAMES = [
  'settings',
  'attempts',
  'questionState',
  'cardState',
  'schedules',
  'checkins',
  'pomodoroSessions',
  'quizSessions',
  'meta',
] as const

export type StoreName = (typeof STORE_NAMES)[number]
