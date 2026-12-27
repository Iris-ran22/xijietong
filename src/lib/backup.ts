// 系解通 · 学习数据备份与恢复
// 导出：{ app:'xijietong', backupVersion:1, exportedAt, data:{ 9 张表 } }
// 导入：先完整校验（格式、版本、每张表、每条记录的关键字段），校验通过才清空并写入；
//       任何一项不合法 → 返回错误，现有数据原封不动。
import { exportAll, importAll, type AllData } from '../db'
import { STORE_NAMES, type StoreName } from '../db/schema'

export const BACKUP_APP = 'xijietong'
export const BACKUP_VERSION = 1

export interface BackupFile {
  app: typeof BACKUP_APP
  backupVersion: number
  /** 导出时间（ISO 字符串） */
  exportedAt: string
  data: AllData
}

/** 生成备份对象（不落盘；界面层再序列化成 JSON 文件下载） */
export async function createBackup(now: Date = new Date()): Promise<BackupFile> {
  const data = await exportAll()
  return { app: BACKUP_APP, backupVersion: BACKUP_VERSION, exportedAt: now.toISOString(), data }
}

/** 备份对象 → 文本 */
export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file)
}

export type ValidationResult = { ok: true; file: BackupFile } | { ok: false; error: string }

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 每张表每条记录必须有的关键字段（类型检查用） */
const REQUIRED_FIELDS: Record<StoreName, Record<string, 'string' | 'number' | 'array'>> = {
  settings: { createdAt: 'number', updatedAt: 'number', nickname: 'string' },
  attempts: { questionId: 'string', at: 'number', date: 'string' },
  questionState: { questionId: 'string' },
  cardState: { knowledgeId: 'string' },
  schedules: { key: 'string', kind: 'string', refId: 'string', nextReviewAt: 'string' },
  checkins: { date: 'string' },
  pomodoroSessions: { startedAt: 'number', endedAt: 'number', date: 'string' },
  quizSessions: { id: 'string', questionIds: 'array' },
  meta: { key: 'string' },
}

function checkType(v: unknown, t: 'string' | 'number' | 'array'): boolean {
  if (t === 'array') return Array.isArray(v)
  if (t === 'number') return typeof v === 'number' && Number.isFinite(v)
  return typeof v === 'string'
}

/** 校验备份对象（不读写数据库） */
export function validateBackup(input: unknown): ValidationResult {
  if (!isPlainObject(input)) return { ok: false, error: '备份文件内容无效：不是对象' }
  if (input.app !== BACKUP_APP) return { ok: false, error: '这不是系解通的备份文件（app 标识不符）' }

  const version = input.backupVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: '备份文件缺少有效的版本号' }
  }
  if (version > BACKUP_VERSION) {
    return { ok: false, error: `备份文件版本较新（v${version}），当前软件只支持到 v${BACKUP_VERSION}，请先更新系解通再导入` }
  }

  if (!isPlainObject(input.data)) return { ok: false, error: '备份文件缺少数据部分（data）' }
  const data = input.data

  for (const store of STORE_NAMES) {
    const list = data[store]
    if (!Array.isArray(list)) return { ok: false, error: `备份文件缺少「${store}」表或格式不对` }
    const required = REQUIRED_FIELDS[store]
    for (let i = 0; i < list.length; i++) {
      const rec = list[i]
      if (!isPlainObject(rec)) return { ok: false, error: `备份文件「${store}」表第 ${i + 1} 条记录格式不对` }
      for (const [field, type] of Object.entries(required)) {
        if (!checkType(rec[field], type)) {
          return { ok: false, error: `备份文件「${store}」表第 ${i + 1} 条记录缺少或损坏字段「${field}」` }
        }
      }
    }
  }

  // 只保留已知的表
  const clean = {} as Record<StoreName, unknown[]>
  for (const store of STORE_NAMES) clean[store] = data[store] as unknown[]
  return { ok: true, file: { app: BACKUP_APP, backupVersion: version, exportedAt: String(input.exportedAt ?? ''), data: clean as AllData } }
}

/** 解析备份文本（JSON）并校验 */
export function parseBackup(text: string): ValidationResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: '备份文件无法解析：不是有效的 JSON 文本' }
  }
  return validateBackup(parsed)
}

/** 用备份对象恢复数据：先校验，通过才写入；不合法则抛错且不改动现有数据 */
export async function restoreBackup(input: unknown): Promise<void> {
  const res = validateBackup(input)
  if (!res.ok) throw new Error(res.error)
  await importAll(res.file.data)
}

/** 用备份文本恢复数据：解析 → 校验 → 写入；不合法抛错且不改动现有数据 */
export async function restoreBackupText(text: string): Promise<void> {
  const res = parseBackup(text)
  if (!res.ok) throw new Error(res.error)
  await importAll(res.file.data)
}
