import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

export interface TopBarProps {
  title: string
  /** 右侧操作区 */
  right?: ReactNode
  /** 自定义返回行为；默认返回上一页，没有上一页就回「今日」 */
  onBack?: () => void
}

/** 二级页面顶部栏：返回按钮 + 居中标题 + 右侧插槽，滚动时吸顶 */
export default function TopBar({ title, right, onBack }: TopBarProps) {
  const navigate = useNavigate()
  const handleBack = () => {
    if (onBack) return onBack()
    if (window.history.length > 1) navigate(-1)
    else navigate('/today')
  }
  return (
    <header className="sticky top-0 z-10 -mx-4 mb-3 flex h-14 items-center bg-bg/90 px-2 backdrop-blur">
      <button
        type="button"
        aria-label="返回"
        onClick={handleBack}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink transition-transform active:scale-95 active:bg-line/60"
      >
        <ChevronLeft size={24} />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-bold text-ink">{title}</h1>
      <div className="flex min-w-11 shrink-0 items-center justify-end gap-1 pr-1">{right}</div>
    </header>
  )
}
