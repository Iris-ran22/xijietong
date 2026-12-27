// 日期工具：全部按本地时区计算，日期键统一用 'YYYY-MM-DD'

const pad = (n: number) => String(n).padStart(2, '0')

/** 把 Date / 时间戳 转成本地日期键 'YYYY-MM-DD' */
export function toDateKey(d: Date | number = new Date()): string {
  const date = typeof d === 'number' ? new Date(d) : d
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
