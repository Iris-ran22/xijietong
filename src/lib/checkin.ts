// 系解通 · 打卡规则：自动打卡判定、连续天数、断签、徽章
import { addDays, diffDays } from './dates'

/** 里程碑徽章（连续打卡天数） */
export const BADGES = [3, 7, 14, 21, 50, 100] as const

export interface AutoCheckinInput {
  /** 今日学习分钟数（番茄钟专注 + 其他） */
  minutes: number
  /** 打卡目标分钟数（来自设置 checkinGoalMinutes） */
  goalMinutes: number
  /** 今日到期复习总数 */
  reviewDueTotal: number
  /** 今日已完成的到期复习数 */
  reviewDoneCount: number
}

/**
 * 自动打卡条件（满足其一）：
 * 1. 今日有到期复习，且全部完成
 * 2. 今日学习分钟数 ≥ 打卡目标（目标需 > 0）
 */
export function shouldAutoCheckin(a: AutoCheckinInput): boolean {
  const reviewDone = a.reviewDueTotal > 0 && a.reviewDoneCount >= a.reviewDueTotal
  const minutesDone = a.goalMinutes > 0 && a.minutes >= a.goalMinutes
  return reviewDone || minutesDone
}

/**
 * 当前连续打卡天数：
 * - 今天已打卡：从今天往前数连续天数
 * - 今天还没打卡，但昨天打了：从昨天往前数（今天还没结束，不算断签）
 * - 今天和昨天都没打：0
 */
export function computeStreak(dates: Iterable<string>, today: string): number {
  const set = new Set(dates)
  let cursor = set.has(today) ? today : addDays(today, -1)
  if (!set.has(cursor)) return 0
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/** 历史最长连续打卡天数 */
export function longestStreak(dates: Iterable<string>): number {
  const sorted = [...new Set(dates)].sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const d of sorted) {
    run = prev !== '' && diffDays(prev, d) === 1 ? run + 1 : 1
    if (run > best) best = run
    prev = d
  }
  return best
}

/** 已经获得的徽章（连续天数达到的里程碑） */
export function earnedBadges(streak: number): number[] {
  return BADGES.filter((b) => streak >= b)
}

/** 下一个还没拿到的徽章；全部拿到返回 null */
export function nextBadge(streak: number): number | null {
  for (const b of BADGES) {
    if (b > streak) return b
  }
  return null
}
