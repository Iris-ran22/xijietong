import { createPortal } from 'react-dom'
import { create } from 'zustand'

type Tone = 'default' | 'success' | 'error'

interface ToastItem {
  id: number
  message: string
  tone: Tone
}

interface ToastState {
  toasts: ToastItem[]
  show: (message: string, tone?: Tone) => void
  dismiss: (id: number) => void
}

const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (message, tone = 'default') => {
    const id = Date.now() + Math.random()
    set({ toasts: [...get().toasts, { id, message, tone }] })
    setTimeout(() => get().dismiss(id), 2200)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))

/** 任意地方调用：toast('已保存') / toast('出错了', 'error') */
export function toast(message: string, tone: Tone = 'default') {
  useToastStore.getState().show(message, tone)
}

const TONE_CLASS: Record<Tone, string> = {
  default: 'bg-ink text-white',
  success: 'bg-primary text-white',
  error: 'bg-error text-white',
}

/** 全局 Toast 容器：放在 App 根组件里一次即可 */
export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts)
  if (toasts.length === 0) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto max-w-[360px] animate-[fadeIn_150ms_ease-out] rounded-full px-4 py-2 text-sm shadow-[var(--shadow-float)] ${TONE_CLASS[t.tone]}`}
        >
          {t.message}
        </div>
      ))}
    </div>,
    document.body,
  )
}
