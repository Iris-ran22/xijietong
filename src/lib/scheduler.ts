// 系解通 · 遗忘曲线调度器（专属复习规律的核心）
// 规则已由 docs/02-技术方案.md 第四节与 tests/scheduler.test.ts 固定，改动需同步更新两处。
//
// 档位间隔 D = [1, 2, 4, 7, 15, 30] 天，stage 取 0..5
// 首次学完：stage = 0，下次 = 今天 + D[0]
// 记得：stage + 1（题目连续两次答对再 +1 档），下次 = 今天 + D[新stage]
// 模糊：stage 不变，下次 = 今天 + max(1, floor(D[stage] / 2))
// 忘了：stage 回到 0，lapses + 1，下次 = 今天 + D[0]
// 考试压缩：见 compressInterval
// 错题加权排序：题目（错题）> 卡片；同级 lapses 多者在前；再按到期日早者在前
import { addDays, diffDays, dueAtOf } from './dates'
import type { ScheduleKind, ScheduleRecord, SelfRating } from '../db/schema'
import { scheduleKey } from '../db/repositories'

export const INTERVALS = [1, 2, 4, 7, 15, 30] as const
export const MAX_STAGE = INTERVALS.length - 1
/** 距离考试在这个天数以内时，复习间隔按剩余天数收紧 */
export const EXAM_SOON_DAYS = 7

/** 距考试还有几天；未设置考试日期返回 undefined（已过考试则返回 ≤ 0） */
export function daysUntilExam(today: string, examDate?: string): number | undefined {
  if (!examDate) return undefined
  return diffDays(today, examDate)
}

/**
 * 考试日期压缩规则：
 * - 没设考试日期 / 已过考试 / 明天就考（≤1 天）：不压缩
 * - 平时：间隔不超过"考前一天"（距考试天数 - 1）
 * - 距考试 ≤ 7 天：间隔再收紧到 ceil(距考试天数 / 2)，最短 1 天
 */
export function compressInterval(days: number, untilExam?: number): number {
  if (untilExam === undefined || untilExam <= 1) return days
  let out = Math.min(days, untilExam - 1)
  if (untilExam <= EXAM_SOON_DAYS) {
    out = Math.min(out, Math.max(1, Math.ceil(untilExam / 2)))
  }
  return Math.max(1, out)
}

/** 档位 → 标准间隔天数 */
export function intervalForStage(stage: number): number {
  return INTERVALS[Math.max(0, Math.min(MAX_STAGE, Math.round(stage)))]
}

/** 从今天起、位于 stage 档时要间隔多少天（已按考试日期压缩） */
export function intervalFor(stage: number, today: string, examDate?: string): number {
  return compressInterval(intervalForStage(stage), daysUntilExam(today, examDate))
}

/** 某档位的下次复习日期 */
export function nextReviewDate(stage: number, today: string, examDate?: string): string {
  return addDays(today, intervalFor(stage, today, examDate))
}

/** 首次学完 / 第一次答错：新建一条 stage 0 的排程，次日复习（受考试压缩约束） */
export function createSchedule(
  kind: ScheduleKind,
  refId: string,
  today: string,
  examDate?: string,
  now = Date.now(),
): ScheduleRecord {
  const nextReviewAt = nextReviewDate(0, today, examDate)
  return {
    key: scheduleKey(kind, refId),
    kind,
    refId,
    stage: 0,
    nextReviewAt,
    dueAt: dueAtOf(nextReviewAt),
    lapses: 0,
    updatedAt: now,
  }
}

export interface RatingOptions {
  /** 题目连续两次答对时跨两档（配合 applyAnswer 使用；卡片自评不传） */
  fastForward?: boolean
  now?: number
}

/** 三档自评后推进排程，返回新的排程记录（不修改原对象） */
export function applyRating(
  rec: ScheduleRecord,
  rating: SelfRating,
  today: string,
  examDate?: string,
  opts: RatingOptions = {},
): ScheduleRecord {
  const until = daysUntilExam(today, examDate)
  let stage = rec.stage
  let lapses = rec.lapses
  let days: number

  if (rating === 'remember') {
    const step = opts.fastForward && rec.lastRating === 'remember' ? 2 : 1
    stage = Math.min(rec.stage + step, MAX_STAGE)
    days = compressInterval(intervalForStage(stage), until)
  } else if (rating === 'fuzzy') {
    days = compressInterval(Math.max(1, Math.floor(intervalForStage(stage) / 2)), until)
  } else {
    // forgot
    stage = 0
    lapses = rec.lapses + 1
    days = compressInterval(intervalForStage(0), until)
  }

  const nextReviewAt = addDays(today, days)
  return {
    ...rec,
    stage,
    lapses,
    nextReviewAt,
    dueAt: dueAtOf(nextReviewAt),
    lastRating: rating,
    lastReviewAt: today,
    updatedAt: opts.now ?? Date.now(),
  }
}

/**
 * 答题驱动排程（题目用）：
 * - 答错：已有排程 → 按"忘了"处理；没有排程 → 新建 stage 0、lapses=1
 * - 答对：已有排程 → 按"记得"推进（上一次也是答对则跨两档）；没有排程 → 不入排程，返回 null
 */
export function applyAnswer(
  rec: ScheduleRecord | null,
  refId: string,
  correct: boolean,
  today: string,
  examDate?: string,
  now = Date.now(),
): ScheduleRecord | null {
  if (!correct) {
    if (rec) {
      return applyRating(rec, 'forgot', today, examDate, { now })
    }
    const created = createSchedule('question', refId, today, examDate, now)
    return { ...created, lapses: 1, lastRating: 'forgot', lastReviewAt: today }
  }
  if (!rec) return null
  return applyRating(rec, 'remember', today, examDate, { fastForward: true, now })
}

/** 排序优先级：题目（错题加权）> 卡片 */
function kindRank(kind: ScheduleKind): number {
  return kind === 'question' ? 0 : 1
}

/**
 * 复习优先排序（不修改原数组）：
 * 题目 > 卡片 → lapses 多者在前 → 到期日早者在前 → 档位低者在前 → key 字典序
 */
export function sortDue<T extends Pick<ScheduleRecord, 'kind' | 'lapses' | 'nextReviewAt' | 'stage' | 'key'>>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      kindRank(a.kind) - kindRank(b.kind) ||
      b.lapses - a.lapses ||
      a.nextReviewAt.localeCompare(b.nextReviewAt) ||
      a.stage - b.stage ||
      a.key.localeCompare(b.key),
  )
}

export interface DailyPlan<T extends Pick<ScheduleRecord, 'kind' | 'lapses' | 'nextReviewAt' | 'stage' | 'key'>> {
  /** 今天要复习的（已排序，最多 reviewLimit 条） */
  today: T[]
  /** 超出上限顺延到明天的（不丢，明天仍是到期状态） */
  deferred: T[]
}

/**
 * 按每日复习上限切分到期条目：
 * - reviewLimit > 0：取排序后的前 reviewLimit 条，其余顺延
 * - reviewLimit === 0：今天不安排，全部顺延
 * - reviewLimit < 0：不设上限，全部安排
 */
export function planDaily<T extends Pick<ScheduleRecord, 'kind' | 'lapses' | 'nextReviewAt' | 'stage' | 'key'>>(
  due: T[],
  reviewLimit: number,
): DailyPlan<T> {
  const sorted = sortDue(due)
  if (reviewLimit < 0) return { today: sorted, deferred: [] }
  const today = sorted.slice(0, reviewLimit)
  return { today, deferred: sorted.slice(today.length) }
}
