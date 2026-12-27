import type { HTMLAttributes } from 'react'

export type MacaronColor = 'mint' | 'pink' | 'cream' | 'lavender' | 'sky' | 'coral'

const ACCENTS: Record<MacaronColor, string> = {
  mint: 'bg-mint',
  pink: 'bg-pink',
  cream: 'bg-cream',
  lavender: 'bg-lavender',
  sky: 'bg-sky',
  coral: 'bg-coral',
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 左侧马卡龙色条（标识分类） */
  accent?: MacaronColor
  /** 内边距：默认 p-4 */
  padded?: boolean
}

/** 白色卡片：20px 圆角 + 轻阴影；可选左侧彩色色条 */
export default function Card({ accent, padded = true, className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-[20px] bg-surface shadow-[var(--shadow-card)] ${padded ? 'p-4' : ''} ${accent ? 'pl-5' : ''} ${className}`}
      {...rest}
    >
      {accent && <span aria-hidden className={`absolute inset-y-0 left-0 w-1.5 ${ACCENTS[accent]}`} />}
      {children}
    </div>
  )
}
