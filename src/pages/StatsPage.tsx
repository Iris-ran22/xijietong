import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Table2 } from 'lucide-react'
import { Card, TopBar } from '../components/ui'
import { ALL_QUESTIONS, getChapter } from '../content'
import * as repo from '../db/repositories'
import { ColumnChart, DataTable, HBarList, Heatmap, type BarRow, type ColumnPoint, type HeatDay } from '../features/stats/Charts'
import { computeStreak } from '../lib/checkin'
import { addDays, toDateKey } from '../lib/dates'
import { chapterMastery, dailyAccuracy, focusMinutesByDate, summarizeAttempts, totalFocusMinutes } from '../lib/stats'

interface StatsData {
  attempts: number
  graded: number
  accuracy: number | null
  totalPomo: number
  totalFocus: number
  streak: number
  totalCheckins: number
  accPoints: ColumnPoint[]
  accTable: string[][]
  focusPoints: ColumnPoint[]
  focusMax: number
  focusTable: string[][]
  chapterRows: BarRow[]
  chapterTable: string[][]
  heatDays: HeatDay[]
  heatTable: string[][]
}

const fmtMD = (k: string) => `${Number(k.slice(5, 7))}/${Number(k.slice(8, 10))}`
const fmtCN = (k: string) => `${Number(k.slice(5, 7))}月${Number(k.slice(8, 10))}日`

async function loadStats(): Promise<StatsData> {
  const today = toDateKey()
  const [attempts, pomodoros, checkins, qStates] = await Promise.all([
    repo.getAllAttempts(),
    repo.getAllPomodoro(),
    repo.getAllCheckins(),
    repo.getAllQuestionStates(),
  ])
  const summary = summarizeAttempts(attempts)
  const dates7 = Array.from({ length: 7 }, (_, i) => addDays(today, -6 + i))

  // 近 7 天正确率
  const acc = dailyAccuracy(attempts, dates7[0], dates7[6])
  const accPoints: ColumnPoint[] = acc.map((r) => ({
    label: fmtMD(r.date),
    value: r.accuracy === null ? null : Math.round(r.accuracy * 100),
    tip: r.accuracy === null ? `${fmtCN(r.date)} · 没有交卷记录` : `${fmtCN(r.date)} · 正确率 ${Math.round(r.accuracy * 100)}% · 做了 ${r.graded} 题`,
  }))
  const accTable = acc.map((r) => [fmtCN(r.date), r.accuracy === null ? '—' : `${Math.round(r.accuracy * 100)}%`, String(r.graded)])

  // 近 7 天专注时长
  const focusMap = focusMinutesByDate(pomodoros)
  const focusPoints: ColumnPoint[] = dates7.map((d) => {
    const v = focusMap[d] ?? 0
    return { label: fmtMD(d), value: v > 0 ? v : null, tip: v > 0 ? `${fmtCN(d)} · 专注 ${v} 分钟` : `${fmtCN(d)} · 没有专注记录` }
  })
  const rawMaxFocus = Math.max(15, ...dates7.map((d) => focusMap[d] ?? 0))
  const focusMax = Math.ceil(rawMaxFocus / 15) * 15
  const focusTable = dates7.map((d) => [fmtCN(d), String(focusMap[d] ?? 0)])

  // 各章掌握度
  const chapterOf: Record<string, string> = {}
  for (const q of ALL_QUESTIONS) chapterOf[q.id] = q.chapter
  const chStats = chapterMastery(qStates, chapterOf).sort((a, b) => b.avgMastery - a.avgMastery)
  const chapterRows: BarRow[] = chStats.map((c) => {
    const title = getChapter(c.chapter)?.title ?? c.chapter
    return {
      key: c.chapter,
      label: title,
      ratio: c.avgMastery / 3,
      valueText: `${Math.round((c.avgMastery / 3) * 100)}%`,
      tip: `${title} · 平均掌握度 ${c.avgMastery}/3 · 做过 ${c.count} 道题 · 累计答错 ${c.wrong} 次`,
    }
  })
  const chapterTable = chStats.map((c) => [getChapter(c.chapter)?.title ?? c.chapter, `${c.avgMastery} / 3`, String(c.count), String(c.wrong)])

  // 最近 5 周打卡热力图
  const ckMap = new Map(checkins.map((c) => [c.date, c]))
  const heatDays: HeatDay[] = Array.from({ length: 35 }, (_, i) => {
    const d = addDays(today, -34 + i)
    const c = ckMap.get(d)
    return { date: d, checked: !!c, minutes: c?.minutes ?? 0 }
  })
  const heatTable = [...heatDays].reverse().map((d) => [fmtCN(d.date), d.checked ? '已打卡' : '未打卡', `${d.minutes} 分钟`])

  return {
    attempts: attempts.length,
    graded: summary.graded,
    accuracy: summary.accuracy,
    totalPomo: pomodoros.filter((p) => p.kind === 'focus' && p.completed).length,
    totalFocus: totalFocusMinutes(pomodoros),
    streak: computeStreak(
      checkins.map((c) => c.date),
      today,
    ),
    totalCheckins: checkins.length,
    accPoints,
    accTable,
    focusPoints,
    focusMax,
    focusTable,
    chapterRows,
    chapterTable,
    heatDays,
    heatTable,
  }
}

// 学习统计页：KPI 概览 + 近 7 天正确率 + 各章掌握度 + 近 7 天专注时长 + 最近 5 周打卡热力图
export default function StatsPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<StatsData | null>(null)

  useEffect(() => {
    let cancelled = false
    void loadStats().then((d) => {
      if (!cancelled) setData(d)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-5xl px-4 pb-10">
      <TopBar title="学习统计" onBack={() => navigate('/me')} />

      {!data ? (
        <p className="py-10 text-center text-sm text-ink-3">加载中…</p>
      ) : (
        <>
          {/* 概览：4 个数字卡片 */}
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Kpi label="累计刷题" value={String(data.attempts)} unit="题" sub={`其中客观题 ${data.graded} 次`} />
            <Kpi
              label="正确率"
              value={data.accuracy === null ? '—' : String(Math.round(data.accuracy * 100))}
              unit={data.accuracy === null ? '' : '%'}
              sub="只统计客观题"
            />
            <Kpi label="专注时长" value={String(data.totalFocus)} unit="分钟" sub={`累计 ${data.totalPomo} 个番茄`} />
            <Kpi label="连续打卡" value={String(data.streak)} unit="天" sub={`累计打卡 ${data.totalCheckins} 天`} />
          </div>

          <ChartCard
            title="近 7 天刷题正确率"
            subtitle="每天交卷后的客观题正确率"
            tableHead={['日期', '正确率', '做题数']}
            tableRows={data.accTable}
          >
            <ColumnChart points={data.accPoints} maxValue={100} unit="%" ariaLabel="近 7 天每天刷题正确率柱状图" />
          </ChartCard>

          <ChartCard
            title="各章掌握度"
            subtitle="平均掌握度 ÷ 3（满分 100%），从高到低排"
            tableHead={['章节', '平均掌握度', '做过', '累计答错']}
            tableRows={data.chapterTable}
          >
            {data.chapterRows.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-3">还没有做题记录，去刷题后这里会显示各章掌握度</p>
            ) : (
              <HBarList rows={data.chapterRows} ariaLabel="各章平均掌握度排行" />
            )}
          </ChartCard>

          <ChartCard
            title="近 7 天专注时长（分钟）"
            subtitle="番茄钟里已完成的专注"
            tableHead={['日期', '专注分钟']}
            tableRows={data.focusTable}
          >
            <ColumnChart points={data.focusPoints} maxValue={data.focusMax} ariaLabel="近 7 天每天专注时长柱状图" />
          </ChartCard>

          <ChartCard
            title="最近 5 周打卡"
            subtitle="点方格看当天详情"
            tableHead={['日期', '打卡', '学习时长']}
            tableRows={data.heatTable}
          >
            <Heatmap days={data.heatDays} />
          </ChartCard>

          <p className="mt-1 text-center text-[11px] leading-relaxed text-ink-3">
            图表颜色已通过色盲友好与对比度校验；每张图右上角点「看数据表」可看具体数字。
          </p>
        </>
      )}
    </div>
  )
}

function Kpi({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <Card className="!p-3.5">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="mt-0.5 text-[26px] leading-tight font-bold text-ink">
        {value}
        {unit && <span className="ml-0.5 text-sm font-semibold text-ink-2">{unit}</span>}
      </p>
      <p className="mt-1 text-[11px] text-ink-3">{sub}</p>
    </Card>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
  tableHead,
  tableRows,
}: {
  title: string
  subtitle?: string
  children: ReactNode
  tableHead: string[]
  tableRows: string[][]
}) {
  const [showTable, setShowTable] = useState(false)
  return (
    <Card className="mb-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-2">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-bg px-2.5 py-1 text-[11px] font-semibold text-ink-2 active:bg-line/60"
        >
          <Table2 size={12} /> {showTable ? '收起表格' : '看数据表'}
        </button>
      </div>
      {showTable ? <DataTable head={tableHead} rows={tableRows} /> : children}
    </Card>
  )
}
