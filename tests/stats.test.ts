// S1.4 统计汇总测试
import { describe, expect, it } from 'vitest'
import { chapterMastery, dailyAccuracy, focusMinutesByDate, summarizeAttempts, totalFocusMinutes } from '../src/lib/stats'
import type { AttemptRecord, PomodoroSessionRecord, QuestionStateRecord } from '../src/db/schema'

function att(over: Partial<AttemptRecord>): AttemptRecord {
  return { questionId: 'q', mode: 'chapter', correct: true, durationMs: 1000, at: 0, date: '2026-12-27', ...over }
}

describe('summarizeAttempts 正确率汇总', () => {
  it('只统计自动判分的作答，名解/简答不计入正确率', () => {
    const s = summarizeAttempts([
      att({ correct: true }),
      att({ correct: false }),
      att({ correct: true }),
      att({ correct: null, selfRating: 'remember' }),
      att({ correct: null, selfRating: 'forgot' }),
    ])
    expect(s).toEqual({ total: 5, graded: 3, correct: 2, wrong: 1, accuracy: 2 / 3 })
  })

  it('没有可判分作答 → accuracy 为 null', () => {
    expect(summarizeAttempts([])).toEqual({ total: 0, graded: 0, correct: 0, wrong: 0, accuracy: null })
    const s = summarizeAttempts([att({ correct: null })])
    expect(s.accuracy).toBeNull()
    expect(s.total).toBe(1)
    expect(s.graded).toBe(0)
  })
})

describe('dailyAccuracy 按天正确率', () => {
  it('区间内每天都有一条，缺的天 accuracy=null；区间外不计', () => {
    const rows = dailyAccuracy(
      [
        att({ date: '2026-12-26', correct: true }),
        att({ date: '2026-12-26', correct: false }),
        att({ date: '2026-12-28', correct: true }),
        att({ date: '2026-12-28', correct: true }),
        att({ date: '2026-12-28', correct: null }), // 主观题不计
        att({ date: '2026-12-30', correct: false }), // 区间外
      ],
      '2026-12-26',
      '2026-12-29',
    )
    expect(rows.map((r) => r.date)).toEqual(['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'])
    expect(rows[0]).toEqual({ date: '2026-12-26', graded: 2, correct: 1, accuracy: 0.5 })
    expect(rows[1]).toEqual({ date: '2026-12-27', graded: 0, correct: 0, accuracy: null })
    expect(rows[2]).toEqual({ date: '2026-12-28', graded: 2, correct: 2, accuracy: 1 })
    expect(rows[3].accuracy).toBeNull()
  })

  it('跨月区间', () => {
    const rows = dailyAccuracy([], '2026-12-30', '2027-01-02')
    expect(rows.map((r) => r.date)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })
})

describe('chapterMastery 各章掌握度', () => {
  const state = (questionId: string, mastery: 0 | 1 | 2 | 3, wrongCount: number): QuestionStateRecord => ({
    questionId,
    mastery,
    wrongCount,
    rightStreak: 0,
    favorite: false,
    inWrongBook: false,
  })

  it('按章节聚合：题数、平均掌握度（两位小数）、累计错次、已掌握数；未知题跳过', () => {
    const rows = chapterMastery(
      [state('q1', 3, 0), state('q2', 1, 2), state('q3', 2, 0), state('q4', 0, 1), state('qX', 3, 0)],
      { q1: 'ch2', q2: 'ch2', q3: 'ch3', q4: 'ch3' },
    )
    expect(rows).toEqual([
      { chapter: 'ch2', count: 2, avgMastery: 2, wrong: 2, mastered: 1 },
      { chapter: 'ch3', count: 2, avgMastery: 1, wrong: 1, mastered: 1 },
    ])
  })

  it('平均掌握度保留两位小数；空列表返回空数组', () => {
    const rows = chapterMastery([state('q1', 1, 0), state('q2', 2, 0), state('q3', 2, 0)], { q1: 'ch1', q2: 'ch1', q3: 'ch1' })
    expect(rows[0].avgMastery).toBe(1.67)
    expect(chapterMastery([], {})).toEqual([])
  })
})

describe('专注时长', () => {
  const p = (over: Partial<PomodoroSessionRecord>): PomodoroSessionRecord => ({
    kind: 'focus',
    minutes: 25,
    startedAt: 1,
    endedAt: 2,
    completed: true,
    date: '2026-12-27',
    ...over,
  })

  it('只统计已完成的专注段（不算休息、不算未完成）', () => {
    const list = [
      p({ date: '2026-12-26', minutes: 25 }),
      p({ date: '2026-12-27', minutes: 25 }),
      p({ date: '2026-12-27', minutes: 25 }),
      p({ date: '2026-12-27', kind: 'shortBreak', minutes: 5 }),
      p({ date: '2026-12-27', minutes: 25, completed: false }),
      p({ date: '2026-12-28', kind: 'longBreak', minutes: 15 }),
    ]
    expect(focusMinutesByDate(list)).toEqual({ '2026-12-26': 25, '2026-12-27': 50 })
    expect(totalFocusMinutes(list)).toBe(75)
    expect(totalFocusMinutes([])).toBe(0)
  })
})
