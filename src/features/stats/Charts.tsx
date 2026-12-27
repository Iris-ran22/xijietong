// 统计页图表组件（按 dataviz 规范：细柱 ≤24px、顶端 4px 圆角、细网格线、只标端点值、
// 点击/悬停出提示、每张图配数据表；颜色只用已校验的 chart-1 系列，文字用文字色）
import { useState } from 'react'

const INK = '#33415C'
const INK_2 = '#6B7A90'
const INK_3 = '#9AA7B8'
const GRID = '#EFE9E3'
const CHART_1 = '#0E9F82'
const CHART_1_SOFT = '#6CC7AE'
const CHART_1_DEEP = '#0E8F75'

// ───────────────────────── 柱状图（按天） ─────────────────────────

export interface ColumnPoint {
  label: string
  /** null = 当天没有数据（不画柱）；0 = 有数据但为 0（画一小段浅色柱） */
  value: number | null
  tip: string
}

export function ColumnChart({ points, maxValue, unit = '', ariaLabel }: { points: ColumnPoint[]; maxValue: number; unit?: string; ariaLabel: string }) {
  const latestWithData = (() => {
    for (let i = points.length - 1; i >= 0; i--) if (points[i].value !== null) return i
    return -1
  })()
  const [sel, setSel] = useState<number | null>(latestWithData >= 0 ? latestWithData : null)

  if (latestWithData < 0) {
    return <p className="py-6 text-center text-sm text-ink-3">还没有数据，去刷一组题或专注一次就会出现在这里</p>
  }

  const W = 320
  const LEFT = 34
  const RIGHT = 8
  const TOP = 18
  const PLOT_H = 104
  const BOTTOM = TOP + PLOT_H
  const PLOT_W = W - LEFT - RIGHT
  const n = points.length
  const band = PLOT_W / n
  const barW = Math.min(24, band * 0.46)

  const yOf = (v: number) => BOTTOM - Math.max(0, Math.min(1, v / maxValue)) * PLOT_H
  const ticks = [0, maxValue / 2, maxValue]

  return (
    <div>
      <svg viewBox={`0 0 ${W} 146`} className="w-full" role="img" aria-label={ariaLabel}>
        {/* 网格线 + y 轴刻度（细实线、退后） */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={yOf(t)} y2={yOf(t)} stroke={GRID} strokeWidth={1} />
            <text x={LEFT - 5} y={yOf(t) + 3} textAnchor="end" fontSize={9} fill={INK_3}>
              {Math.round(t)}
              {unit}
            </text>
          </g>
        ))}

        {points.map((p, i) => {
          const cx = LEFT + i * band + band / 2
          const isSel = sel === i
          return (
            <g key={i}>
              {p.value !== null &&
                (() => {
                  const v = p.value
                  const y = yOf(v)
                  const rawH = BOTTOM - y
                  const h = v === 0 ? 2 : Math.max(3, rawH)
                  const top = BOTTOM - h
                  const x = cx - barW / 2
                  const r = Math.min(4, h, barW / 2)
                  const fill = v === 0 ? CHART_1_SOFT : isSel ? CHART_1_DEEP : CHART_1
                  const d = `M ${x} ${BOTTOM} L ${x} ${top + r} Q ${x} ${top} ${x + r} ${top} L ${x + barW - r} ${top} Q ${x + barW} ${top} ${x + barW} ${top + r} L ${x + barW} ${BOTTOM} Z`
                  return <path d={d} fill={fill} />
                })()}
              {/* 只给最新一个有数据的那根标数值（端点直标） */}
              {i === latestWithData && p.value !== null && (
                <text x={cx} y={yOf(p.value) - 5} textAnchor="middle" fontSize={10} fontWeight={700} fill={INK}>
                  {p.value}
                  {unit}
                </text>
              )}
              <text x={cx} y={BOTTOM + 14} textAnchor="middle" fontSize={9.5} fill={INK_2}>
                {p.label}
              </text>
              {/* 点击/悬停热区：整条带宽，比柱子大得多 */}
              <rect
                x={LEFT + i * band}
                y={TOP}
                width={band}
                height={PLOT_H + 22}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setSel(i)}
                onClick={() => setSel(i)}
              >
                <title>{p.tip}</title>
              </rect>
            </g>
          )
        })}
      </svg>
      <p className="mt-1 min-h-[18px] text-center text-xs text-ink-2">{sel !== null ? points[sel]?.tip : '点柱子查看当天数据'}</p>
    </div>
  )
}

// ───────────────────────── 横向排行条（各章掌握度） ─────────────────────────

export interface BarRow {
  key: string
  label: string
  /** 0..1 */
  ratio: number
  valueText: string
  tip: string
}

export function HBarList({ rows, ariaLabel }: { rows: BarRow[]; ariaLabel: string }) {
  const [sel, setSel] = useState(0)
  return (
    <div>
      <div className="grid gap-3" role="list" aria-label={ariaLabel}>
        {rows.map((r, i) => (
          <button
            key={r.key}
            type="button"
            role="listitem"
            onMouseEnter={() => setSel(i)}
            onClick={() => setSel(i)}
            className="block w-full text-left"
          >
            <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
              <span className="font-medium text-ink">{r.label}</span>
              <span className="text-ink-2 tabular-nums">{r.valueText}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-r-[4px] bg-line/70">
              <div
                className="h-full rounded-r-[4px] transition-[width] duration-500"
                style={{ width: `${Math.round(Math.max(0, Math.min(1, r.ratio)) * 100)}%`, background: i === sel ? CHART_1_DEEP : CHART_1 }}
              />
            </div>
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-[18px] text-center text-xs text-ink-2">{rows[sel]?.tip}</p>
    </div>
  )
}

// ───────────────────────── 打卡热力图（最近 5 周） ─────────────────────────

export interface HeatDay {
  date: string
  checked: boolean
  minutes: number
}

const WEEK_ROWS = ['一', '二', '三', '四', '五', '六', '日']
/** 打卡且学习分钟数达到该值算"学得扎实"（深色档） */
export const HEAT_STRONG_MINUTES = 30

function mondayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number)
  return (new Date(y, m - 1, d).getDay() + 6) % 7 // 0 = 周一 … 6 = 周日
}

export function Heatmap({ days }: { days: HeatDay[] }) {
  const [sel, setSel] = useState(days.length - 1)
  const offset = days.length > 0 ? mondayIndex(days[0].date) : 0
  const cols = Math.ceil((offset + days.length) / 7)
  const selected = days[sel]

  return (
    <div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `18px repeat(${cols}, minmax(0, 1fr))` }}>
        {WEEK_ROWS.map((w, row) => (
          <div key={w} className="contents">
            <span className="flex items-center justify-center text-[10px] text-ink-3">{w}</span>
            {Array.from({ length: cols }, (_, col) => {
              const idx = col * 7 + row - offset
              if (idx < 0 || idx >= days.length) return <span key={`${col}`} />
              const d = days[idx]
              const strong = d.checked && d.minutes >= HEAT_STRONG_MINUTES
              const bg = !d.checked ? 'bg-line/70' : strong ? 'bg-chart-1-deep' : 'bg-chart-1-soft'
              return (
                <button
                  key={d.date}
                  type="button"
                  aria-label={`${d.date} ${d.checked ? `已打卡 ${d.minutes} 分钟` : '未打卡'}`}
                  onClick={() => setSel(idx)}
                  className={`aspect-square w-full rounded-[7px] ${bg} ${idx === sel ? 'ring-2 ring-ink/40 ring-offset-1' : ''}`}
                >
                  <title>{`${d.date} ${d.checked ? `已打卡 · 学习 ${d.minutes} 分钟` : '未打卡'}`}</title>
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {/* 图例 */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-2">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-3 rounded bg-line/70" /> 未打卡
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-3 rounded bg-chart-1-soft" /> 已打卡
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block size-3 rounded bg-chart-1-deep" /> 打卡且学习 ≥ {HEAT_STRONG_MINUTES} 分钟
        </span>
      </div>

      {selected && (
        <p className="mt-2 text-center text-xs text-ink-2">
          {Number(selected.date.slice(5, 7))}月{Number(selected.date.slice(8, 10))}日 ·{' '}
          {selected.checked ? `已打卡 · 学习 ${selected.minutes} 分钟` : '未打卡'}
        </p>
      )}
    </div>
  )
}

// ───────────────────────── 数据表（每张图的可读版本） ─────────────────────────

export function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} className="py-1.5 pr-2 font-semibold text-ink-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/60 last:border-b-0">
              {r.map((c, j) => (
                <td key={j} className={`py-1.5 pr-2 whitespace-nowrap text-ink ${j > 0 ? 'tabular-nums' : ''}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
