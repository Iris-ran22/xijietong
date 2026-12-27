import type { ReactNode } from 'react'

export interface ProgressRingProps {
  /** 进度 0..1（超出范围会自动夹紧） */
  value: number
  size?: number
  stroke?: number
  color?: string
  track?: string
  /** 圆环中间的内容（数字/百分比） */
  children?: ReactNode
}

/** SVG 进度环：底 --line，进度主色，平滑过渡 */
export default function ProgressRing({
  value,
  size = 96,
  stroke = 10,
  color = 'var(--color-primary)',
  track = 'var(--color-line)',
  children,
}: ProgressRingProps) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped)}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}
