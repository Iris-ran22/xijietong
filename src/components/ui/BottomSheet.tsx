import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** 固定底部操作区 */
  footer?: ReactNode
}

/** 底部滑出弹层：顶部 24px 圆角、半透明遮罩、内部可滚动；点遮罩 / 按 Esc / 点 ✕ 关闭 */
export default function BottomSheet({ open, onClose, title, children, footer }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title ?? '弹层'}>
      <div className="absolute inset-0 animate-[fadeIn_150ms_ease-out] bg-ink/35" onClick={onClose} />
      <div
        className="absolute bottom-0 left-1/2 flex max-h-[85dvh] w-full max-w-[480px] md:max-w-xl -translate-x-1/2 animate-[sheetUp_220ms_ease-out] flex-col rounded-t-[24px] bg-surface shadow-[var(--shadow-float)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" />
        <div className="flex shrink-0 items-center justify-between px-5 pt-2 pb-2">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full text-ink-2 active:bg-line/60"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
