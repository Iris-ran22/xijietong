import { useState, type ReactNode } from 'react'

export interface FlipCardProps {
  front: ReactNode
  back: ReactNode
  /** 受控翻转状态；不传则由组件自己管理 */
  flipped?: boolean
  onFlip?: (next: boolean) => void
  /** 需要给定高度，例如 "h-56" */
  className?: string
}

/** 翻卡：点击/回车/空格翻转显示背面（名词解释、简答、背诵卡用）；高度由 className 指定 */
export default function FlipCard({ front, back, flipped, onFlip, className = '' }: FlipCardProps) {
  const [inner, setInner] = useState(false)
  const isFlipped = flipped ?? inner
  const toggle = () => {
    const next = !isFlipped
    if (flipped === undefined) setInner(next)
    onFlip?.(next)
  }
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label={isFlipped ? '查看正面' : '查看背面'}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          toggle()
        }
      }}
      className={`[perspective:1200px] cursor-pointer select-none ${className}`}
    >
      <div
        className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${
          isFlipped ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        <div className="h-full w-full [backface-visibility:hidden]">{front}</div>
        <div className="absolute inset-0 h-full w-full [backface-visibility:hidden] [transform:rotateY(180deg)]">{back}</div>
      </div>
    </div>
  )
}
