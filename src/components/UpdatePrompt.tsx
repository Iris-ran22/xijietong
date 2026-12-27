import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from './ui'

/**
 * PWA 更新提示（放在 App 根组件里一次即可）：
 * - 首次缓存完成：轻提示"已缓存完成，没网也能用了"
 * - 发布新版本后用户再打开：底部弹出"系解通有新内容啦 · 立即更新 / 稍后"，点立即更新会刷新到新版本（学习数据不受影响）
 * - 每小时静默检查一次更新
 */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        setInterval(() => void registration.update(), 60 * 60 * 1000)
      }
    },
  })

  useEffect(() => {
    if (offlineReady) {
      toast('已缓存完成，没网也能用了', 'success')
      setOfflineReady(false)
    }
  }, [offlineReady, setOfflineReady])

  if (!needRefresh) return null

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4"
      style={{ paddingBottom: 'calc(4.75rem + env(safe-area-inset-bottom))' }}
      role="status"
    >
      <div className="pointer-events-auto flex w-full max-w-[448px] items-center gap-2 rounded-[20px] bg-ink px-4 py-3 text-sm text-white shadow-[var(--shadow-float)]">
        <span className="min-w-0 flex-1 font-semibold">系解通有新内容啦</span>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-white/80 active:bg-white/10"
        >
          稍后
        </button>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white active:scale-95"
        >
          立即更新
        </button>
      </div>
    </div>
  )
}
