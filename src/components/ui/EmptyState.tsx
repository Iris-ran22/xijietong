import type { ReactNode } from 'react'

export interface EmptyStateProps {
  /** 小图标（emoji，每屏最多 1 个） */
  emoji?: string
  title: string
  description?: string
  action?: ReactNode
}

/** 空状态：圆底 emoji + 一句鼓励文案 + 可选按钮 */
export default function EmptyState({ emoji = '🌱', title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[20px] bg-surface/70 px-6 py-10 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-3xl">{emoji}</div>
      <p className="mt-1 font-semibold text-ink">{title}</p>
      {description && <p className="max-w-[260px] text-[13px] leading-relaxed text-ink-2">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
