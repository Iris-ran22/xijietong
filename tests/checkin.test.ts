// S1.4 打卡规则测试
import { describe, expect, it } from 'vitest'
import { BADGES, computeStreak, earnedBadges, longestStreak, nextBadge, shouldAutoCheckin } from '../src/lib/checkin'

describe('自动打卡条件 shouldAutoCheckin', () => {
  const base = { minutes: 0, goalMinutes: 15, reviewDueTotal: 0, reviewDoneCount: 0 }

  it('今日有到期复习且全部完成 → 自动打卡（不管学了多久）', () => {
    expect(shouldAutoCheckin({ ...base, reviewDueTotal: 5, reviewDoneCount: 5 })).toBe(true)
    expect(shouldAutoCheckin({ ...base, reviewDueTotal: 1, reviewDoneCount: 3 })).toBe(true) // 超额完成也算
  })

  it('到期复习没做完 → 不打卡（除非时长达标）', () => {
    expect(shouldAutoCheckin({ ...base, reviewDueTotal: 5, reviewDoneCount: 4 })).toBe(false)
    expect(shouldAutoCheckin({ ...base, reviewDueTotal: 5, reviewDoneCount: 4, minutes: 14 })).toBe(false)
    expect(shouldAutoCheckin({ ...base, reviewDueTotal: 5, reviewDoneCount: 4, minutes: 15 })).toBe(true)
  })

  it('今天没有到期任务时，不是自动打卡（要做满目标时长）', () => {
    expect(shouldAutoCheckin({ ...base })).toBe(false)
    expect(shouldAutoCheckin({ ...base, minutes: 10 })).toBe(false)
    expect(shouldAutoCheckin({ ...base, minutes: 15 })).toBe(true)
    expect(shouldAutoCheckin({ ...base, minutes: 100 })).toBe(true)
  })

  it('目标时长 ≤ 0 时不会"躺赢"', () => {
    expect(shouldAutoCheckin({ ...base, goalMinutes: 0, minutes: 0 })).toBe(false)
    expect(shouldAutoCheckin({ ...base, goalMinutes: -5, minutes: 30 })).toBe(false)
  })
})

describe('连续打卡 computeStreak', () => {
  it('今天已打卡：从今天往前数', () => {
    expect(computeStreak(['2026-12-27'], '2026-12-27')).toBe(1)
    expect(computeStreak(['2026-12-25', '2026-12-26', '2026-12-27'], '2026-12-27')).toBe(3)
  })

  it('今天还没打卡但昨天打了：连续天数保持，不算断签', () => {
    expect(computeStreak(['2026-12-25', '2026-12-26'], '2026-12-27')).toBe(2)
  })

  it('中间断一天：只算最近一段连续', () => {
    expect(computeStreak(['2026-12-20', '2026-12-21', '2026-12-23', '2026-12-24', '2026-12-25'], '2026-12-26')).toBe(3)
  })

  it('今天和昨天都没打卡 → 0（断签）', () => {
    expect(computeStreak(['2026-12-20', '2026-12-21'], '2026-12-27')).toBe(0)
    expect(computeStreak([], '2026-12-27')).toBe(0)
  })

  it('跨月、跨年连续', () => {
    expect(computeStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3)
  })

  it('重复日期与乱序不影响结果', () => {
    expect(computeStreak(['2026-12-27', '2026-12-26', '2026-12-26', '2026-12-25'], '2026-12-27')).toBe(3)
  })
})

describe('最长连续 longestStreak', () => {
  it('取历史最长一段', () => {
    expect(longestStreak([])).toBe(0)
    expect(longestStreak(['2026-12-01'])).toBe(1)
    expect(longestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06'])).toBe(3)
    expect(longestStreak(['2026-12-31', '2027-01-01', '2027-01-02'])).toBe(3)
  })
})

describe('徽章', () => {
  it('里程碑为 3 / 7 / 14 / 21 / 50 / 100 天', () => {
    expect([...BADGES]).toEqual([3, 7, 14, 21, 50, 100])
  })

  it('earnedBadges：达到即获得（可同时获得多个）', () => {
    expect(earnedBadges(0)).toEqual([])
    expect(earnedBadges(2)).toEqual([])
    expect(earnedBadges(3)).toEqual([3])
    expect(earnedBadges(7)).toEqual([3, 7])
    expect(earnedBadges(30)).toEqual([3, 7, 14, 21])
    expect(earnedBadges(100)).toEqual([3, 7, 14, 21, 50, 100])
    expect(earnedBadges(365)).toEqual([3, 7, 14, 21, 50, 100])
  })

  it('nextBadge：下一个要冲的徽章', () => {
    expect(nextBadge(0)).toBe(3)
    expect(nextBadge(2)).toBe(3)
    expect(nextBadge(3)).toBe(7)
    expect(nextBadge(99)).toBe(100)
    expect(nextBadge(100)).toBeNull()
  })
})
