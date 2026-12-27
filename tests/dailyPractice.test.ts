// 每日一练选题逻辑测试（纯函数，不依赖数据库）
import { describe, expect, it } from 'vitest'
import { DAILY_PRACTICE_SIZE, pickDailyQuestionIds, seededShuffle } from '../src/features/quiz/dailyPractice'

const pool = Array.from({ length: 60 }, (_, i) => ({ id: `q${i + 1}` }))

describe('每日一练选题', () => {
  it('默认 20 题，到期错题排在最前面，不重复', () => {
    const attempted = new Set(Array.from({ length: 56 }, (_, i) => `q${i + 5}`)) // 只有 q1~q4 没做过
    const ids = pickDailyQuestionIds({
      date: '2026-12-28',
      dueIds: ['q1', 'q2', 'q3'],
      pool,
      attempted,
      masteryOf: (id) => (['q5', 'q6', 'q7'].includes(id) ? 1 : attempted.has(id) ? 3 : 0),
    })
    expect(ids.length).toBe(DAILY_PRACTICE_SIZE)
    expect(ids.slice(0, 3)).toEqual(['q1', 'q2', 'q3'])
    expect(new Set(ids).size).toBe(ids.length)
    // 没练过的新题 q4 会被选进来
    expect(ids).toContain('q4')
  })

  it('没练过的题和掌握度低的题优先于已掌握的题', () => {
    const attempted = new Set(pool.map((q) => q.id))
    for (const id of ['q10', 'q11']) attempted.delete(id) // q10/q11 没练过
    const weak = new Set(['q20', 'q21', 'q22']) // 掌握度 1
    const ids = pickDailyQuestionIds({
      date: '2026-12-28',
      dueIds: [],
      pool,
      attempted,
      masteryOf: (id) => (weak.has(id) ? 1 : attempted.has(id) ? 3 : 0),
      target: 12,
    })
    expect(ids.length).toBe(12)
    expect(ids).toContain('q10')
    expect(ids).toContain('q11')
    expect(ids.some((id) => weak.has(id))).toBe(true)
  })

  it('同一天多次生成题目一致，换一天会变化', () => {
    const base = {
      dueIds: ['q5', 'q6'],
      pool,
      attempted: new Set<string>(),
      masteryOf: () => 0,
    }
    const a = pickDailyQuestionIds({ ...base, date: '2026-12-28' })
    const b = pickDailyQuestionIds({ ...base, date: '2026-12-28' })
    const c = pickDailyQuestionIds({ ...base, date: '2026-12-29' })
    expect(a).toEqual(b)
    expect(a.slice(0, 2)).toEqual(['q5', 'q6'])
    expect(c.slice(0, 2)).toEqual(['q5', 'q6'])
    expect(a).not.toEqual(c)
  })

  it('到期错题比目标题量多时只取目标题量；无效/重复的到期 id 自动跳过', () => {
    const manyDue = Array.from({ length: 25 }, (_, i) => `q${i + 1}`)
    const ids = pickDailyQuestionIds({
      date: '2026-12-28',
      dueIds: ['not-exist', 'q1', 'q1', ...manyDue],
      pool,
      attempted: new Set(),
      masteryOf: () => 0,
      target: 20,
    })
    expect(ids.length).toBe(20)
    expect(ids[0]).toBe('q1')
    expect(ids.every((id) => id !== 'not-exist')).toBe(true)
    expect(new Set(ids).size).toBe(20)
  })

  it('固定种子打乱结果稳定且是同一批元素', () => {
    const a = seededShuffle(pool, 'seed-x')
    const b = seededShuffle(pool, 'seed-x')
    const c = seededShuffle(pool, 'seed-y')
    expect(a).toEqual(b)
    expect(a.map((q) => q.id).sort()).toEqual(pool.map((q) => q.id).sort())
    expect(a).not.toEqual(c)
  })
})
