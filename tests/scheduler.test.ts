// S1.2 遗忘曲线调度器测试
import { describe, expect, it } from 'vitest'
import { addDays, diffDays, dueAtOf, isValidDateKey } from '../src/lib/dates'
import {
  EXAM_SOON_DAYS,
  INTERVALS,
  MAX_STAGE,
  applyAnswer,
  applyRating,
  compressInterval,
  createSchedule,
  daysUntilExam,
  intervalFor,
  intervalForStage,
  nextReviewDate,
  planDaily,
  sortDue,
} from '../src/lib/scheduler'
import type { ScheduleRecord } from '../src/db/schema'

const TODAY = '2026-12-28'

function mk(over: Partial<ScheduleRecord> & Pick<ScheduleRecord, 'key' | 'kind' | 'refId'>): ScheduleRecord {
  return {
    stage: 0,
    nextReviewAt: TODAY,
    dueAt: dueAtOf(TODAY),
    lapses: 0,
    updatedAt: 0,
    ...over,
  }
}

describe('日期工具', () => {
  it('addDays / diffDays / isValidDateKey / dueAtOf', () => {
    expect(addDays('2026-12-28', 1)).toBe('2026-12-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-12', -16)).toBe('2026-12-27')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29') // 闰年
    expect(diffDays('2026-12-28', '2027-01-12')).toBe(15)
    expect(diffDays('2027-01-12', '2026-12-28')).toBe(-15)
    expect(isValidDateKey('2027-01-12')).toBe(true)
    expect(isValidDateKey('2027-02-30')).toBe(false)
    expect(isValidDateKey('2027-1-2')).toBe(false)
    expect(dueAtOf('2027-01-12')).toBe(new Date(2027, 0, 12).getTime())
  })
})

describe('档位间隔', () => {
  it('标准间隔为 1/2/4/7/15/30 天，越界取边界', () => {
    expect([...INTERVALS]).toEqual([1, 2, 4, 7, 15, 30])
    expect(intervalForStage(0)).toBe(1)
    expect(intervalForStage(5)).toBe(30)
    expect(intervalForStage(99)).toBe(30)
    expect(intervalForStage(-3)).toBe(1)
    expect(MAX_STAGE).toBe(5)
  })

  it('没设考试日期时不压缩', () => {
    expect(intervalFor(5, TODAY)).toBe(30)
    expect(nextReviewDate(0, TODAY)).toBe('2026-12-29')
    expect(daysUntilExam(TODAY)).toBeUndefined()
  })
})

describe('考试日期压缩 compressInterval', () => {
  it('距考试 > 7 天：只限制不超过考前一天', () => {
    expect(compressInterval(30, 16)).toBe(15) // 今天 12-28，考试 01-12
    expect(compressInterval(7, 16)).toBe(7)
    expect(compressInterval(30, 10)).toBe(9)
    expect(compressInterval(4, 8)).toBe(4)
  })

  it('距考试 ≤ 7 天：间隔收紧到 ceil(距考天数/2)，最短 1 天', () => {
    expect(EXAM_SOON_DAYS).toBe(7)
    expect(compressInterval(30, 7)).toBe(4) // ceil(3.5)=4
    expect(compressInterval(4, 7)).toBe(4)
    expect(compressInterval(7, 7)).toBe(4)
    expect(compressInterval(15, 6)).toBe(3)
    expect(compressInterval(30, 5)).toBe(3)
    expect(compressInterval(30, 4)).toBe(2)
    expect(compressInterval(30, 3)).toBe(2)
    expect(compressInterval(30, 2)).toBe(1)
  })

  it('没设考试日期 / 已过考试 / 明天就考（≤1 天）：不压缩', () => {
    expect(compressInterval(30, undefined)).toBe(30)
    expect(compressInterval(30, 0)).toBe(30)
    expect(compressInterval(30, -3)).toBe(30)
    expect(compressInterval(30, 1)).toBe(30)
  })

  it('始终最短 1 天', () => {
    expect(compressInterval(1, 2)).toBe(1)
    expect(compressInterval(0, 5)).toBe(1)
  })
})

describe('createSchedule 首次学完', () => {
  it('stage 0，次日复习', () => {
    const s = createSchedule('card', 'k1', TODAY, undefined, 123)
    expect(s).toMatchObject({ key: 'card:k1', kind: 'card', refId: 'k1', stage: 0, lapses: 0, nextReviewAt: '2026-12-29', updatedAt: 123 })
    expect(s.dueAt).toBe(dueAtOf('2026-12-29'))
  })

  it('受考试压缩：距考 2 天时仍是次日（1 天）', () => {
    const s = createSchedule('card', 'k1', '2027-01-10', '2027-01-12')
    expect(s.nextReviewAt).toBe('2027-01-11')
  })
})

describe('applyRating 三档反馈', () => {
  const base = mk({ key: 'card:k1', kind: 'card', refId: 'k1', stage: 0 })

  it('记得：逐档推进 1→2→4→7→15→30 天，到顶保持', () => {
    let rec = base
    const expected = [
      { stage: 1, next: addDays(TODAY, 2) },
      { stage: 2, next: addDays(TODAY, 4) },
      { stage: 3, next: addDays(TODAY, 7) },
      { stage: 4, next: addDays(TODAY, 15) },
      { stage: 5, next: addDays(TODAY, 30) },
      { stage: 5, next: addDays(TODAY, 30) },
    ]
    for (const e of expected) {
      rec = applyRating(rec, 'remember', TODAY, undefined, { now: 1 })
      expect(rec.stage).toBe(e.stage)
      expect(rec.nextReviewAt).toBe(e.next)
      expect(rec.lastRating).toBe('remember')
      expect(rec.lastReviewAt).toBe(TODAY)
    }
    expect(rec.lapses).toBe(0)
  })

  it('模糊：档位不变，间隔取半（至少 1 天）', () => {
    expect(applyRating(mk({ ...base, stage: 0 }), 'fuzzy', TODAY).nextReviewAt).toBe(addDays(TODAY, 1)) // floor(1/2)=0→1
    expect(applyRating(mk({ ...base, stage: 1 }), 'fuzzy', TODAY).nextReviewAt).toBe(addDays(TODAY, 1)) // floor(2/2)=1
    expect(applyRating(mk({ ...base, stage: 2 }), 'fuzzy', TODAY).nextReviewAt).toBe(addDays(TODAY, 2)) // floor(4/2)=2
    const r3 = applyRating(mk({ ...base, stage: 3 }), 'fuzzy', TODAY)
    expect(r3.nextReviewAt).toBe(addDays(TODAY, 3)) // floor(7/2)=3
    expect(r3.stage).toBe(3)
    expect(applyRating(mk({ ...base, stage: 5 }), 'fuzzy', TODAY).nextReviewAt).toBe(addDays(TODAY, 15))
  })

  it('忘了：回到 stage 0，lapses+1，次日再来', () => {
    const r = applyRating(mk({ ...base, stage: 4, lapses: 1 }), 'forgot', TODAY)
    expect(r.stage).toBe(0)
    expect(r.lapses).toBe(2)
    expect(r.nextReviewAt).toBe(addDays(TODAY, 1))
    expect(r.lastRating).toBe('forgot')
  })

  it('不修改原对象', () => {
    const orig = mk({ ...base, stage: 2 })
    const copy = { ...orig }
    applyRating(orig, 'remember', TODAY)
    expect(orig).toEqual(copy)
  })

  it('fastForward：仅连续两次"记得"时跨两档（上限 stage 5）', () => {
    const first = applyRating(mk({ ...base, stage: 0, lastRating: 'forgot' }), 'remember', TODAY, undefined, { fastForward: true })
    expect(first.stage).toBe(1) // 上次不是 remember → 正常 +1
    const second = applyRating(first, 'remember', TODAY, undefined, { fastForward: true })
    expect(second.stage).toBe(3) // 1 + 2
    expect(second.nextReviewAt).toBe(addDays(TODAY, 7))
    const capped = applyRating(mk({ ...base, stage: 4, lastRating: 'remember' }), 'remember', TODAY, undefined, { fastForward: true })
    expect(capped.stage).toBe(5)
    // 卡片自评不传 fastForward → 永远 +1
    const card = applyRating(mk({ ...base, stage: 1, lastRating: 'remember' }), 'remember', TODAY)
    expect(card.stage).toBe(2)
  })
})

describe('applyAnswer 答题驱动', () => {
  it('答错且没有排程 → 新建：stage 0，lapses 1，次日复习', () => {
    const r = applyAnswer(null, 'q1', false, TODAY, undefined, 9)
    expect(r).not.toBeNull()
    expect(r).toMatchObject({ key: 'question:q1', kind: 'question', refId: 'q1', stage: 0, lapses: 1, lastRating: 'forgot', lastReviewAt: TODAY, nextReviewAt: '2026-12-29', updatedAt: 9 })
  })

  it('答错且已有排程 → 按"忘了"：回到 stage 0，lapses+1', () => {
    const rec = mk({ key: 'question:q1', kind: 'question', refId: 'q1', stage: 3, lapses: 1 })
    const r = applyAnswer(rec, 'q1', false, TODAY)
    expect(r?.stage).toBe(0)
    expect(r?.lapses).toBe(2)
    expect(r?.nextReviewAt).toBe('2026-12-29')
  })

  it('答对且已有排程 → 按"记得"推进；连续两次答对跨两档', () => {
    const rec = mk({ key: 'question:q1', kind: 'question', refId: 'q1', stage: 1, lastRating: 'forgot' })
    const r1 = applyAnswer(rec, 'q1', true, TODAY)
    expect(r1?.stage).toBe(2)
    expect(r1?.nextReviewAt).toBe(addDays(TODAY, 4))
    const r2 = applyAnswer(r1, 'q1', true, TODAY)
    expect(r2?.stage).toBe(4)
    expect(r2?.nextReviewAt).toBe(addDays(TODAY, 15))
  })

  it('答对但不在排程中 → 不入排程', () => {
    expect(applyAnswer(null, 'q1', true, TODAY)).toBeNull()
  })
})

describe('到期判断与排序 sortDue', () => {
  it('题目优先于卡片；同级 lapses 多者在前；再按到期日早者在前', () => {
    const items: ScheduleRecord[] = [
      mk({ key: 'card:c1', kind: 'card', refId: 'c1', lapses: 3, nextReviewAt: '2026-12-27' }),
      mk({ key: 'card:c2', kind: 'card', refId: 'c2', lapses: 0, nextReviewAt: '2026-12-26' }),
      mk({ key: 'question:q1', kind: 'question', refId: 'q1', lapses: 0, nextReviewAt: '2026-12-28' }),
      mk({ key: 'question:q2', kind: 'question', refId: 'q2', lapses: 2, nextReviewAt: '2026-12-28' }),
      mk({ key: 'question:q3', kind: 'question', refId: 'q3', lapses: 2, nextReviewAt: '2026-12-27' }),
      mk({ key: 'card:c3', kind: 'card', refId: 'c3', lapses: 3, nextReviewAt: '2026-12-26' }),
    ]
    const orig = [...items]
    const sorted = sortDue(items)
    expect(sorted.map((s) => s.key)).toEqual([
      'question:q3', // lapses 2, 12-27 → 更早到期排前
      'question:q2', // lapses 2, 12-28
      'question:q1', // lapses 0
      'card:c3', // lapses 3, 12-26
      'card:c1', // lapses 3, 12-27
      'card:c2', // lapses 0
    ])
    expect(items).toEqual(orig) // 不改原数组
  })
})

describe('每日上限 planDaily', () => {
  const due: ScheduleRecord[] = Array.from({ length: 5 }, (_, i) =>
    mk({ key: `question:q${i}`, kind: 'question', refId: `q${i}`, lapses: 4 - i, nextReviewAt: '2026-12-28' }),
  )

  it('超出上限的部分顺延，不丢项', () => {
    const plan = planDaily(due, 3)
    expect(plan.today.map((s) => s.refId)).toEqual(['q0', 'q1', 'q2'])
    expect(plan.deferred.map((s) => s.refId)).toEqual(['q3', 'q4'])
    expect(plan.today.length + plan.deferred.length).toBe(due.length)
  })

  it('上限大于到期数 → 全部今天做；上限 0 → 全部顺延；负数 → 不设上限', () => {
    expect(planDaily(due, 10).today).toHaveLength(5)
    expect(planDaily(due, 10).deferred).toHaveLength(0)
    const zero = planDaily(due, 0)
    expect(zero.today).toHaveLength(0)
    expect(zero.deferred).toHaveLength(5)
    expect(planDaily(due, -1).today).toHaveLength(5)
    expect(planDaily([], 5)).toEqual({ today: [], deferred: [] })
  })
})
