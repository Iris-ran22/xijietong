// S1.1 数据库层测试（fake-indexeddb 模拟浏览器 IndexedDB）
import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { clearAll, closeDB, deleteAppDB, exportAll, importAll } from '../src/db'
import * as repo from '../src/db/repositories'
import { toDateKey } from '../src/lib/dates'

beforeEach(async () => {
  await deleteAppDB()
})
afterAll(async () => {
  await closeDB()
})

describe('日期工具', () => {
  it('toDateKey 输出本地日期 YYYY-MM-DD', () => {
    expect(toDateKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
    expect(toDateKey(new Date(2026, 11, 27))).toBe('2026-12-27')
  })
})

describe('设置 settings', () => {
  it('首次读取写入默认值，再次读取不变', async () => {
    const s = await repo.getSettings()
    expect(s.nickname).toBe('同学')
    expect(s.dailyReviewLimit).toBe(30)
    expect(s.pomodoro.focusMin).toBe(25)
    const again = await repo.getSettings()
    expect(again.createdAt).toBe(s.createdAt)
  })

  it('局部更新：pomodoro 合并，createdAt 不变，updatedAt 更新', async () => {
    const first = await repo.getSettings()
    await new Promise((r) => setTimeout(r, 5))
    const next = await repo.updateSettings({ nickname: '小苒', examDate: '2027-01-12', pomodoro: { focusMin: 30 } as never })
    expect(next.nickname).toBe('小苒')
    expect(next.examDate).toBe('2027-01-12')
    expect(next.pomodoro.focusMin).toBe(30)
    expect(next.pomodoro.shortBreakMin).toBe(5) // 未传的字段保留
    expect(next.createdAt).toBe(first.createdAt)
    expect(next.updatedAt).toBeGreaterThan(first.updatedAt)
    expect((await repo.getSettings()).nickname).toBe('小苒')
  })
})

describe('答题记录 attempts', () => {
  it('新增后可按题目、按日期、按全部查询', async () => {
    const id1 = await repo.addAttempt({ questionId: 'demo-q1', mode: 'chapter', selected: ['B'], correct: true, durationMs: 5000, at: new Date(2026, 11, 27, 10).getTime() })
    await repo.addAttempt({ questionId: 'demo-q1', mode: 'review', selected: ['A'], correct: false, durationMs: 8000, at: new Date(2026, 11, 28, 9).getTime() })
    await repo.addAttempt({ questionId: 'demo-q2', mode: 'chapter', selected: ['C'], correct: true, durationMs: 4000, at: new Date(2026, 11, 27, 11).getTime() })
    expect(typeof id1).toBe('number')

    const byQ = await repo.getAttemptsByQuestion('demo-q1')
    expect(byQ).toHaveLength(2)
    expect(byQ[0].date).toBe('2026-12-27')

    const byDate = await repo.getAttemptsByDate('2026-12-27')
    expect(byDate).toHaveLength(2)
    expect(byDate.every((a) => a.date === '2026-12-27')).toBe(true)

    expect(await repo.getAllAttempts()).toHaveLength(3)
  })
})

describe('题目状态 questionState', () => {
  it('不存在返回 null；局部更新自动补默认值', async () => {
    expect(await repo.getQuestionState('demo-q1')).toBeNull()
    const s1 = await repo.updateQuestionState('demo-q1', { inWrongBook: true, wrongCount: 1 })
    expect(s1).toMatchObject({ questionId: 'demo-q1', mastery: 0, wrongCount: 1, rightStreak: 0, favorite: false, inWrongBook: true })
    const s2 = await repo.updateQuestionState('demo-q1', { favorite: true })
    expect(s2.inWrongBook).toBe(true)
    expect(s2.favorite).toBe(true)
    expect(await repo.getWrongBook()).toHaveLength(1)
    expect(await repo.getFavorites()).toEqual(['demo-q1'])
  })
})

describe('知识点状态 cardState', () => {
  it('收藏与掌握度', async () => {
    expect(await repo.getCardState('demo-k1')).toBeNull()
    const c = await repo.updateCardState('demo-k1', { favorite: true, mastery: 2, learnedAt: 1000 })
    expect(c).toMatchObject({ knowledgeId: 'demo-k1', mastery: 2, favorite: true, learnedAt: 1000 })
    expect(await repo.getAllCardStates()).toHaveLength(1)
  })
})

describe('复习排程 schedules', () => {
  const base = { stage: 0, lapses: 0, dueAt: 0 }

  it('保存、按 kind+refId 读取、删除', async () => {
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'demo-k1', nextReviewAt: '2026-12-28' })
    const got = await repo.getSchedule('card', 'demo-k1')
    expect(got?.key).toBe('card:demo-k1')
    expect(got?.nextReviewAt).toBe('2026-12-28')
    expect(got?.updatedAt).toBeGreaterThan(0)
    await repo.deleteSchedule('card', 'demo-k1')
    expect(await repo.getSchedule('card', 'demo-k1')).toBeNull()
  })

  it('到期查询只返回 nextReviewAt <= 今天 的，按日期升序', async () => {
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'k1', nextReviewAt: '2026-12-26' })
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'k2', nextReviewAt: '2026-12-28' })
    await repo.saveSchedule({ ...base, kind: 'question', refId: 'q1', nextReviewAt: '2026-12-28' })
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'k3', nextReviewAt: '2026-12-30' })

    const due = await repo.getDueSchedules('2026-12-28')
    expect(due.map((s) => `${s.kind}:${s.refId}`)).toEqual(['card:k1', 'card:k2', 'question:q1'])
    expect(await repo.getDueSchedules('2026-12-25')).toHaveLength(0)
    expect(await repo.getAllSchedules()).toHaveLength(4)
  })

  it('同一对象重复保存为覆盖而不是新增', async () => {
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'k1', nextReviewAt: '2026-12-28' })
    await repo.saveSchedule({ ...base, kind: 'card', refId: 'k1', stage: 1, nextReviewAt: '2026-12-30' })
    expect(await repo.getAllSchedules()).toHaveLength(1)
    expect((await repo.getSchedule('card', 'k1'))?.stage).toBe(1)
  })
})

describe('打卡 checkins', () => {
  it('保存、读取、区间查询', async () => {
    await repo.saveCheckin({ date: '2026-12-26', minutes: 20, questionCount: 10, pomodoroCount: 1, auto: true })
    await repo.saveCheckin({ date: '2026-12-27', minutes: 30, questionCount: 15, pomodoroCount: 2, auto: true, sealedAt: 123 })
    await repo.saveCheckin({ date: '2026-12-30', minutes: 10, questionCount: 5, pomodoroCount: 0, auto: false })
    expect((await repo.getCheckin('2026-12-27'))?.minutes).toBe(30)
    expect(await repo.getCheckin('2026-12-25')).toBeNull()
    const range = await repo.getCheckinsInRange('2026-12-26', '2026-12-27')
    expect(range.map((c) => c.date)).toEqual(['2026-12-26', '2026-12-27'])
    expect(await repo.getAllCheckins()).toHaveLength(3)
  })
})

describe('番茄钟 pomodoroSessions', () => {
  it('新增、按日期、按区间', async () => {
    await repo.addPomodoroSession({ kind: 'focus', minutes: 25, startedAt: new Date(2026, 11, 27, 9).getTime(), endedAt: new Date(2026, 11, 27, 9, 25).getTime(), completed: true, taskLabel: '骨学' })
    await repo.addPomodoroSession({ kind: 'focus', minutes: 25, startedAt: new Date(2026, 11, 28, 9).getTime(), endedAt: new Date(2026, 11, 28, 9, 25).getTime(), completed: true })
    await repo.addPomodoroSession({ kind: 'shortBreak', minutes: 5, startedAt: new Date(2026, 11, 27, 9, 25).getTime(), endedAt: new Date(2026, 11, 27, 9, 30).getTime(), completed: false })
    expect(await repo.getPomodoroByDate('2026-12-27')).toHaveLength(2)
    expect(await repo.getPomodoroInRange('2026-12-27', '2026-12-27')).toHaveLength(2)
    expect(await repo.getPomodoroInRange('2026-12-27', '2026-12-28')).toHaveLength(3)
  })
})

describe('练习会话 quizSessions', () => {
  it('保存、读取、删除', async () => {
    const rec = { id: 's1', mode: 'chapter', title: '示例', questionIds: ['demo-q1', 'demo-q2'], answers: { 'demo-q1': { selected: ['B'] } }, index: 1, startedAt: 1, updatedAt: 2 }
    await repo.saveQuizSession(rec)
    expect(await repo.getQuizSession('s1')).toEqual(rec)
    await repo.saveQuizSession({ ...rec, index: 2, updatedAt: 3 })
    expect((await repo.getQuizSession('s1'))?.index).toBe(2)
    await repo.deleteQuizSession('s1')
    expect(await repo.getQuizSession('s1')).toBeNull()
  })
})

describe('meta', () => {
  it('读写任意值', async () => {
    expect(await repo.getMeta('backupVersion')).toBeUndefined()
    await repo.setMeta('backupVersion', 1)
    expect(await repo.getMeta<number>('backupVersion')).toBe(1)
  })
})

describe('持久化与整库导入导出', () => {
  it('关库重开后数据还在', async () => {
    await repo.updateSettings({ nickname: '持久化' })
    await repo.addAttempt({ questionId: 'demo-q1', mode: 'chapter', selected: ['B'], correct: true, durationMs: 1000, at: Date.now() })
    await repo.saveCheckin({ date: '2026-12-27', minutes: 15, questionCount: 8, pomodoroCount: 0, auto: true })

    await closeDB() // 模拟关闭页面

    expect((await repo.getSettings()).nickname).toBe('持久化')
    expect(await repo.getAllAttempts()).toHaveLength(1)
    expect((await repo.getCheckin('2026-12-27'))?.minutes).toBe(15)
  })

  it('导出 → 清空 → 导入，数据一致', async () => {
    await repo.updateSettings({ nickname: '备份测试', examDate: '2027-01-12' })
    await repo.addAttempt({ questionId: 'demo-q1', mode: 'chapter', selected: ['B'], correct: true, durationMs: 1000, at: 1000, date: '2026-12-27' })
    await repo.updateQuestionState('demo-q1', { favorite: true, inWrongBook: true })
    await repo.updateCardState('demo-k1', { mastery: 1 })
    await repo.saveSchedule({ kind: 'card', refId: 'demo-k1', stage: 0, nextReviewAt: '2026-12-28', dueAt: 1, lapses: 0 })
    await repo.saveCheckin({ date: '2026-12-27', minutes: 15, questionCount: 8, pomodoroCount: 0, auto: true })
    await repo.addPomodoroSession({ kind: 'focus', minutes: 25, startedAt: 1, endedAt: 2, completed: true, date: '2026-12-27' })
    await repo.saveQuizSession({ id: 's1', mode: 'chapter', title: '示例', questionIds: ['demo-q1'], answers: {}, index: 0, startedAt: 1, updatedAt: 1 })
    await repo.setMeta('k', 'v')

    const snapshot = await exportAll()

    await clearAll()
    const afterClear = await exportAll()
    expect(afterClear.attempts).toHaveLength(0)
    expect(afterClear.settings).toHaveLength(0)
    expect(afterClear.schedules).toHaveLength(0)

    await importAll(snapshot)
    expect(await exportAll()).toEqual(snapshot)
  })
})
