import type { HTMLAttributes } from 'react'
import type { MacaronColor } from './Card'

export type PillTone = MacaronColor | 'primary' | 'error' | 'warning' | 'neutral'

const TONES: Record<PillTone, string> = {
  mint: 'bg-mint/60 text-ink',
  pink: 'bg-pink/60 text-ink',
  cream: 'bg-cream/80 text-ink',
  lavender: 'bg-lavender/50 text-ink',
  sky: 'bg-sky/60 text-ink',
  coral: 'bg-coral/60 text-ink',
  primary: 'bg-primary-soft text-primary',
  error: 'bg-error-soft text-error',
  warning: 'bg-warning-soft text-warning',
  neutral: 'border border-line bg-bg text-ink-2',
}

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: PillTone
}

/** 小圆角标签：来源、章节、口腔重点、老师强调（★）等 */
export default function Pill({ tone = 'mint', className = '', children, ...rest }: PillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs leading-5 font-medium ${TONES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </span>
  )
}
