// S1.4 日历提醒 .ics 生成测试
import { describe, expect, it } from 'vitest'
import { ICS_FILENAME, buildDailyReminderIcs, escapeIcsText, foldIcsLine } from '../src/lib/ics'

const enc = new TextEncoder()
const NOW = new Date(Date.UTC(2026, 11, 27, 10, 0, 0)) // 2026-12-27T10:00:00Z

function build(over: Partial<Parameters<typeof buildDailyReminderIcs>[0]> = {}) {
  return buildDailyReminderIcs({ time: '20:00', startDate: '2026-12-27', untilDate: '2027-01-11', now: NOW, ...over })
}

/** 把折行还原成逻辑行（去掉 CRLF+空格） */
function unfold(ics: string): string {
  return ics.replace(/\r\n /g, '')
}

describe('每日提醒 .ics', () => {
  const ics = build()

  it('基本结构：VCALENDAR / VERSION / PRODID / UID / VEVENT / VALARM', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics).toContain('\r\nVERSION:2.0\r\n')
    expect(ics).toContain('PRODID:-//XiJieTong//')
    expect(ics).toContain('BEGIN:VTIMEZONE\r\nTZID:Asia/Shanghai')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toMatch(/\r\nUID:xjt-daily-reminder-20261227-2000@xijietong\.local\r\n/)
    expect(ics).toContain('BEGIN:VALARM\r\nACTION:DISPLAY')
    expect(ics).toContain('\r\nTRIGGER:PT0M\r\n')
    expect(ics).toContain('END:VEVENT\r\nEND:VCALENDAR\r\n')
  })

  it('开始时间带 Asia/Shanghai 时区，持续 5 分钟', () => {
    expect(ics).toContain('DTSTART;TZID=Asia/Shanghai:20261227T200000')
    expect(ics).toContain('DTEND;TZID=Asia/Shanghai:20261227T200500')
  })

  it('RRULE 每日重复，UNTIL 为考试前一天的北京时间 23:59:59 转 UTC', () => {
    // 2027-01-11 23:59:59 +08:00 = 2027-01-11T15:59:59Z
    expect(ics).toContain('RRULE:FREQ=DAILY;UNTIL=20270111T155959Z')
  })

  it('不传 untilDate → 无限重复，只有 FREQ=DAILY', () => {
    const inf = build({ untilDate: undefined })
    expect(inf).toContain('\r\nRRULE:FREQ=DAILY\r\n')
    expect(inf).not.toContain('UNTIL')
  })

  it('SUMMARY 含"系解通"；DTSTAMP 为 UTC 时间', () => {
    expect(unfold(ics)).toContain('SUMMARY:系解通 · 今日复习提醒')
    expect(ics).toContain('\r\nDTSTAMP:20261227T100000Z\r\n')
  })

  it('时间补零：08:05 → 080500；跨午夜结束时间自动进位到次日', () => {
    const early = build({ time: '08:05' })
    expect(early).toContain('DTSTART;TZID=Asia/Shanghai:20261227T080500')
    expect(early).toContain('DTEND;TZID=Asia/Shanghai:20261227T081000')
    const late = build({ time: '23:58' })
    expect(late).toContain('DTSTART;TZID=Asia/Shanghai:20261227T235800')
    expect(late).toContain('DTEND;TZID=Asia/Shanghai:20261228T000300')
  })

  it('换行全部是 CRLF，没有单独的 LF 或 CR', () => {
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    expect(ics.endsWith('\r\n')).toBe(true)
  })

  it('每一物理行不超过 75 字节（UTF-8）', () => {
    for (const line of ics.split('\r\n')) {
      expect(enc.encode(line).length).toBeLessThanOrEqual(75)
    }
  })

  it('长文本被折行，还原后内容完整', () => {
    const longDesc = '这是一段很长的复习提醒说明文字，用来测试日历文件的中文折行是否正确。'.repeat(3)
    const longIcs = build({ description: longDesc })
    expect(longIcs.split('\r\n').length).toBeGreaterThan(ics.split('\r\n').length)
    expect(unfold(longIcs)).toContain(`DESCRIPTION:${longDesc}`)
    for (const line of longIcs.split('\r\n')) {
      expect(enc.encode(line).length).toBeLessThanOrEqual(75)
    }
    // 续行以空格开头
    const contLines = longIcs.split('\r\n').filter((l) => l.startsWith(' '))
    expect(contLines.length).toBeGreaterThan(0)
  })

  it('UID 稳定：相同参数生成相同 UID；可自定义', () => {
    expect(build().match(/UID:.*/)![0]).toBe(build().match(/UID:.*/)![0])
    expect(build({ uid: 'my-uid@test' })).toContain('\r\nUID:my-uid@test\r\n')
  })

  it('文件名', () => {
    expect(ICS_FILENAME).toBe('系解通-每日复习提醒.ics')
  })
})

describe('转义与折行工具', () => {
  it('escapeIcsText：反斜杠、分号、逗号、换行', () => {
    expect(escapeIcsText('A, B; C\\D')).toBe('A\\, B\\; C\\\\D')
    expect(escapeIcsText('第一行\n第二行')).toBe('第一行\\n第二行')
    expect(escapeIcsText('第一行\r\n第二行')).toBe('第一行\\n第二行')
  })

  it('标题里的特殊字符被正确转义进 SUMMARY', () => {
    const ics = build({ title: '系解通, 复习; 打卡\n加油' })
    expect(unfold(ics)).toContain('SUMMARY:系解通\\, 复习\\; 打卡\\n加油')
  })

  it('foldIcsLine：短行原样返回，长行按 75 字节折', () => {
    expect(foldIcsLine('SHORT:abc')).toBe('SHORT:abc')
    const folded = foldIcsLine('X:' + '汉'.repeat(40)) // 2 + 120 字节
    for (const l of folded.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe('X:' + '汉'.repeat(40))
    expect(folded.split('\r\n').slice(1).every((l) => l.startsWith(' '))).toBe(true)
  })
})
