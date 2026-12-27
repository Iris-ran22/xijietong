// 系解通 · 生成手机日历提醒文件（.ics，iCalendar / RFC 5545）
// 用途：一键导出"每天定时复习提醒"，安卓/iPhone 打开即导入日历（时区固定 Asia/Shanghai，无夏令时）

export interface DailyReminderOptions {
  /** 每天提醒时间 'HH:mm'（24 小时制） */
  time: string
  /** 第一次提醒日期 'YYYY-MM-DD' */
  startDate: string
  /** 最后一次提醒日期 'YYYY-MM-DD'（含当天，一般填考试前一天或考试当天）；不传则无限重复 */
  untilDate?: string
  /** 标题（默认 "系解通 · 今日复习提醒"） */
  title?: string
  /** 备注（默认 "打开系解通，完成今天的复习任务并打卡。"） */
  description?: string
  /** 唯一标识（默认按开始日期和时间生成；同一天同一时间重复导出保持稳定） */
  uid?: string
  /** 生成时间（DTSTAMP，默认当前时间） */
  now?: Date
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 文本转义：反斜杠、分号、逗号、换行 */
export function escapeIcsText(s: string): string {
  return s
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

/** 按 RFC 5545 折行：每行不超过 75 个字节（UTF-8），续行以空格开头 */
export function foldIcsLine(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const parts: string[] = []
  let cur = ''
  let curBytes = 0
  for (const ch of line) {
    const b = enc.encode(ch).length
    if (curBytes + b > 75) {
      parts.push(cur)
      cur = ' ' + ch
      curBytes = 1 + b
    } else {
      cur += ch
      curBytes += b
    }
  }
  if (cur) parts.push(cur)
  return parts.join('\r\n')
}

/** 'YYYY-MM-DD' + 'HH:mm' → 本地时间 'YYYYMMDDTHHmm00' */
function localDateTime(dateKey: string, time: string): string {
  const [y, m, d] = dateKey.split('-')
  const [hh, mm] = time.split(':')
  return `${y}${m}${d}T${hh}${mm}00`
}

/** UTC 时间 'YYYYMMDDTHHmmssZ'（时区 Asia/Shanghai = UTC+8） */
function toUtcStamp(ms: number): string {
  const t = new Date(ms)
  return (
    `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}` +
    `T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}${pad(t.getUTCSeconds())}Z`
  )
}

/** untilDate 当天 23:59:59（北京时间）对应的 UTC 时间戳 */
function untilUtc(untilDate: string): number {
  const [y, m, d] = untilDate.split('-').map(Number)
  return Date.UTC(y, m - 1, d, 23, 59, 59) - 8 * 60 * 60 * 1000
}

/** 生成每日提醒的 .ics 文本（CRLF 换行） */
export function buildDailyReminderIcs(opts: DailyReminderOptions): string {
  const { time, startDate, untilDate } = opts
  const title = opts.title ?? '系解通 · 今日复习提醒'
  const description = opts.description ?? '打开系解通，完成今天的复习任务并打卡。'
  const hhmm = time.replace(':', '')
  const uid = opts.uid ?? `xjt-daily-reminder-${startDate.replace(/-/g, '')}-${hhmm}@xijietong.local`
  const stamp = toUtcStamp((opts.now ?? new Date()).getTime())
  const [hh, mm] = time.split(':').map(Number)
  const endMinutes = hh * 60 + mm + 5 // 提醒事件持续 5 分钟
  const endTime = `${pad(Math.floor(endMinutes / 60) % 24)}:${pad(endMinutes % 60)}`
  const endDate = endMinutes >= 24 * 60 ? nextDay(startDate) : startDate

  const rrule = untilDate ? `RRULE:FREQ=DAILY;UNTIL=${toUtcStamp(untilUtc(untilDate))}` : 'RRULE:FREQ=DAILY'

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//XiJieTong//XiJieTong Study Reminder//ZH-CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Shanghai',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:CST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Shanghai:${localDateTime(startDate, time)}`,
    `DTEND;TZID=Asia/Shanghai:${localDateTime(endDate, endTime)}`,
    rrule,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(foldIcsLine).join('\r\n') + '\r\n'
}

function nextDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + 1))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** 文件名：系解通-每日复习提醒.ics（实际下载在界面层用 Blob 实现） */
export const ICS_FILENAME = '系解通-每日复习提醒.ics'
