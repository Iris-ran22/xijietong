// 系解通 · IndexedDB 打开/关闭/整库导出导入
import { deleteDB, openDB, type IDBPDatabase } from 'idb'
import { DB_NAME, DB_VERSION, SETTINGS_KEY, STORE_NAMES, type XjtDB } from './schema'

let dbPromise: Promise<IDBPDatabase<XjtDB>> | null = null

/** 获取数据库连接（单例；首次调用时建表） */
export function getDB(): Promise<IDBPDatabase<XjtDB>> {
  if (!dbPromise) {
    dbPromise = openDB<XjtDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('settings')

        const attempts = db.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true })
        attempts.createIndex('byQuestionId', 'questionId')
        attempts.createIndex('byDate', 'date')

        db.createObjectStore('questionState', { keyPath: 'questionId' })
        db.createObjectStore('cardState', { keyPath: 'knowledgeId' })

        const schedules = db.createObjectStore('schedules', { keyPath: 'key' })
        schedules.createIndex('byNextReviewAt', 'nextReviewAt')

        db.createObjectStore('checkins', { keyPath: 'date' })

        const pomodoro = db.createObjectStore('pomodoroSessions', { keyPath: 'id', autoIncrement: true })
        pomodoro.createIndex('byDate', 'date')

        db.createObjectStore('quizSessions', { keyPath: 'id' })
        db.createObjectStore('meta', { keyPath: 'key' })
      },
    })
  }
  return dbPromise
}

/** 关闭连接（下次调用 getDB 会重新打开；测试与备份前使用） */
export async function closeDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise
    db.close()
    dbPromise = null
  }
}

/** 删除整个数据库（仅测试/重置用，正式数据请先备份） */
export async function deleteAppDB(): Promise<void> {
  await closeDB()
  await deleteDB(DB_NAME)
}

/** 导出全部表的数据（备份的底层步骤；S1.5 会在外层加版本号与校验） */
export async function exportAll() {
  const db = await getDB()
  const [
    settings,
    attempts,
    questionState,
    cardState,
    schedules,
    checkins,
    pomodoroSessions,
    quizSessions,
    meta,
  ] = await Promise.all([
    db.getAll('settings'),
    db.getAll('attempts'),
    db.getAll('questionState'),
    db.getAll('cardState'),
    db.getAll('schedules'),
    db.getAll('checkins'),
    db.getAll('pomodoroSessions'),
    db.getAll('quizSessions'),
    db.getAll('meta'),
  ])
  return {
    settings,
    attempts,
    questionState,
    cardState,
    schedules,
    checkins,
    pomodoroSessions,
    quizSessions,
    meta,
  }
}

export type AllData = Awaited<ReturnType<typeof exportAll>>

/** 清空全部表（保留表结构） */
export async function clearAll(): Promise<void> {
  const db = await getDB()
  for (const name of STORE_NAMES) {
    await db.clear(name)
  }
}

/** 导入整库数据（先清空再写入；调用方需先用 S1.5 的校验函数验证文件） */
export async function importAll(data: AllData): Promise<void> {
  await clearAll()
  const db = await getDB()
  for (const r of data.settings) await db.put('settings', r, SETTINGS_KEY)
  for (const r of data.attempts) await db.put('attempts', r)
  for (const r of data.questionState) await db.put('questionState', r)
  for (const r of data.cardState) await db.put('cardState', r)
  for (const r of data.schedules) await db.put('schedules', r)
  for (const r of data.checkins) await db.put('checkins', r)
  for (const r of data.pomodoroSessions) await db.put('pomodoroSessions', r)
  for (const r of data.quizSessions) await db.put('quizSessions', r)
  for (const r of data.meta) await db.put('meta', r)
}
