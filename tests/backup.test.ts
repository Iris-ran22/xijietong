// S1.5 备份与恢复测试
import 'fake-indexeddb/auto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { clearAll, closeDB, deleteAppDB, exportAll, importAll } from '../src/db'
import * as repo from '../src/db/repositories'
import {
  BACKUP_APP,
  BACKUP_VERSION,
  createBackup,
  parseBackup,
  restoreBackup,
  restoreBackupText,
  serializeBackup,
  validateBackup,
} from '../src/lib/backup'

beforeEach(async () => {
  await deleteAppDB()
})
afterAll(async () => {
  await closeDB()
})

/** 往每张表都写一点数据 */
async function seed() {
  await repo.updateSettings({ nickname: '备份同学', examDate: '2027-01-12' })
  await repo.addAttempt({ questionId: 'q1', mode: 'chapter', selected: ['B'], correct: true, durationMs: 1200, at: 1000, date: '2026-12-27' })
  await repo.updateQuestionState('q1', { mastery: 1, favorite: true, inWrongBook: true, wrongCount: 1 })
  await repo.updateCardState('k1', { mastery: 2, favorite: true, learnedAt: 2000 })
  await repo.saveSchedule({ kind: 'card', refId: 'k1', stage: 1, nextReviewAt: '2026-12-30', dueAt: 3, lapses: 0 })
  await repo.saveCheckin({ date: '2026-12-27', minutes: 25, questionCount: 10, pomodoroCount: 1, auto: true, sealedAt: 4 })
  await repo.addPomodoroSession({ kind: 'focus', minutes: 25, startedAt: 10, endedAt: 20, completed: true, date: '2026-12-27' })
  await repo.saveQuizSession({ id: 's1', mode: 'chapter', title: '示例', questionIds: ['q1'], answers: {}, index: 0, startedAt: 1, updatedAt: 1 })
  await repo.setMeta('backupVersion', BACKUP_VERSION)
}

const VALID_EMPTY = () => ({
  app: BACKUP_APP,
  backupVersion: BACKUP_VERSION,
  exportedAt: '2026-12-27T00:00:00.000Z',
  data: {
    settings: [], attempts: [], questionState: [], cardState: [], schedules: [],
    checkins: [], pomodoroSessions: [], quizSessions: [], meta: [],
  },
})

describe('导出 createBackup', () => {
  it('包含 app、backupVersion、exportedAt、data（9 张表）', async () => {
    await seed()
    const now = new Date('2026-12-27T12:00:00.000Z')
    const file = await createBackup(now)
    expect(file.app).toBe('xijietong')
    expect(file.backupVersion).toBe(1)
    expect(file.exportedAt).toBe('2026-12-27T12:00:00.000Z')
    expect(Object.keys(file.data).sort()).toEqual(
      ['settings', 'attempts', 'questionState', 'cardState', 'schedules', 'checkins', 'pomodoroSessions', 'quizSessions', 'meta'].sort(),
    )
    expect(file.data.settings).toHaveLength(1)
    expect(file.data.attempts).toHaveLength(1)
    expect(file.data.schedules).toHaveLength(1)
    expect(file.data.checkins).toHaveLength(1)
    expect(file.data.questionState[0].favorite).toBe(true)
    expect(file.data.meta).toEqual([{ key: 'backupVersion', value: 1 }])
  })
})

describe('校验 validateBackup', () => {
  it('合法空备份通过', () => {
    const r = validateBackup(VALID_EMPTY())
    expect(r.ok).toBe(true)
  })

  it('非对象 / 标识不符 / 缺版本 / 缺数据 → 不通过', () => {
    expect(validateBackup(null).ok).toBe(false)
    expect(validateBackup('abc').ok).toBe(false)
    expect(validateBackup([]).ok).toBe(false)
    const badApp = { ...VALID_EMPTY(), app: 'other' }
    expect(validateBackup(badApp)).toMatchObject({ ok: false, error: expect.stringContaining('不是系解通的备份') })
    const noVer = { ...VALID_EMPTY(), backupVersion: undefined }
    expect(validateBackup(noVer)).toMatchObject({ ok: false, error: expect.stringContaining('版本号') })
    expect(validateBackup({ ...VALID_EMPTY(), backupVersion: 0 }).ok).toBe(false)
    expect(validateBackup({ ...VALID_EMPTY(), backupVersion: 1.5 }).ok).toBe(false)
    const noData = { ...VALID_EMPTY(), data: null }
    expect(validateBackup(noData)).toMatchObject({ ok: false, error: expect.stringContaining('data') })
  })

  it('版本比当前软件新 → 提示先更新软件', () => {
    const r = validateBackup({ ...VALID_EMPTY(), backupVersion: 2 })
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining('v2') })
    expect((r as { error: string }).error).toContain('请先更新')
  })

  it('缺少某张表或表不是数组 → 不通过', () => {
    const f = VALID_EMPTY() as { data: Record<string, unknown> }
    delete f.data.checkins
    expect(validateBackup(f)).toMatchObject({ ok: false, error: expect.stringContaining('checkins') })
    const g = VALID_EMPTY() as { data: Record<string, unknown> }
    g.data.schedules = 'oops'
    expect(validateBackup(g).ok).toBe(false)
  })

  it('某条记录缺关键字段或类型不对 → 指出哪张表第几条哪个字段', () => {
    const f = VALID_EMPTY() as { data: { attempts: unknown[] } }
    f.data.attempts.push({ questionId: 'q1', at: 1000 }) // 缺 date
    const r = validateBackup(f)
    expect(r).toMatchObject({ ok: false })
    expect((r as { error: string }).error).toContain('attempts')
    expect((r as { error: string }).error).toContain('第 1 条')
    expect((r as { error: string }).error).toContain('date')

    const g = VALID_EMPTY() as { data: { quizSessions: unknown[] } }
    g.data.quizSessions.push({ id: 's1', questionIds: 'not-array' })
    expect(validateBackup(g)).toMatchObject({ ok: false, error: expect.stringContaining('questionIds') })

    const h = VALID_EMPTY() as { data: { attempts: unknown[] } }
    h.data.attempts.push('str')
    expect(validateBackup(h)).toMatchObject({ ok: false, error: expect.stringContaining('第 1 条记录格式不对') })
  })
})

describe('解析 parseBackup', () => {
  it('不是 JSON → 无法解析', () => {
    expect(parseBackup('not json at all')).toMatchObject({ ok: false, error: expect.stringContaining('无法解析') })
    expect(parseBackup('')).toMatchObject({ ok: false })
  })

  it('合法文本解析通过', () => {
    const r = parseBackup(JSON.stringify(VALID_EMPTY()))
    expect(r.ok).toBe(true)
  })
})

describe('恢复 restoreBackup / restoreBackupText', () => {
  it('导出 → 清空 → 恢复：数据一致', async () => {
    await seed()
    const before = await exportAll()
    const text = serializeBackup(await createBackup())

    await clearAll()
    expect(await exportAll()).not.toEqual(before)

    await restoreBackupText(text)
    expect(await exportAll()).toEqual(before)
    expect((await repo.getSettings()).nickname).toBe('备份同学')
    expect(await repo.getAllAttempts()).toHaveLength(1)
    expect(await repo.getPomodoroByDate('2026-12-27')).toHaveLength(1)
  })

  it('备份对象直接恢复也可以', async () => {
    await seed()
    const before = await exportAll()
    const file = await createBackup()
    await clearAll()
    await restoreBackup(file)
    expect(await exportAll()).toEqual(before)
  })

  it('非法备份 → 抛错，且现有数据原封不动', async () => {
    await seed()
    const before = await exportAll()
    const bad = { ...VALID_EMPTY(), backupVersion: 99 }
    await expect(restoreBackup(bad)).rejects.toThrow(/版本较新/)
    await expect(restoreBackupText('{broken')).rejects.toThrow(/无法解析/)

    const broken = VALID_EMPTY() as { data: { checkins: unknown[] }; app: string }
    broken.data.checkins.push({ minutes: 10 }) // 缺 date
    await expect(restoreBackup(broken)).rejects.toThrow(/checkins/)
    // 外来文件（app 不对）
    await expect(restoreBackup({ ...VALID_EMPTY(), app: 'wechat' })).rejects.toThrow(/不是系解通/)

    expect(await exportAll()).toEqual(before) // 一点都没动
  })

  it('恢复空备份 = 清空所有数据（合法操作）', async () => {
    await seed()
    await restoreBackup(VALID_EMPTY())
    const after = await exportAll()
    expect(after.attempts).toHaveLength(0)
    expect(after.settings).toHaveLength(0)
    expect(after.schedules).toHaveLength(0)
  })
})

describe('importAll 底层（S1.1 已测）仍然可用', () => {
  it('exportAll → clearAll → importAll 一致', async () => {
    await seed()
    const snap = await exportAll()
    await clearAll()
    await importAll(snap)
    expect(await exportAll()).toEqual(snap)
  })
})
