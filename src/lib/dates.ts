// 日期工具：全部按本地时区计算，日期键统一用 'YYYY-MM-DD'
// 日期键之间的加减用 UTC 正午对齐计算，避免夏令时/时区造成的偏差

const pad = (n: number) => String(n).padStart(2, '0')
const DAY_MS = 24 * 60 * 60 * 1000

/** 把 Date / 时间戳 转成本地日期键 'YYYY-MM-DD' */
export function toDateKey(d: Date | number = new Date()): string {
  const date = typeof d === 'number' ? new Date(d) : d
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** 日期键 → UTC 毫秒（仅用于日期差计算） */
function keyToUTC(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** 日期键加减天数，返回新的日期键 */
export function addDays(key: string, days: number): string {
  const t = new Date(keyToUTC(key) + days * DAY_MS)
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** 两个日期键相差的天数：to - from（to 在后为正） */
export function diffDays(from: string, to: string): number {
  return Math.round((keyToUTC(to) - keyToUTC(from)) / DAY_MS)
}

/** 日期键 → 当天本地 00:00 的时间戳（排程 dueAt 用） */
export function dueAtOf(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

/** 是否为合法日期键 'YYYY-MM-DD' */
export function isValidDateKey(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}
