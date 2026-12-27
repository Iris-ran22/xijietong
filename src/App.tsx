// 系解通 · 应用根组件
// S0.2：仅验证工程可运行；S0.4 会替换为带底部导航的应用外壳。
export default function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-20 items-center justify-center rounded-[24px] bg-mint text-4xl shadow-[var(--shadow-card)]">
        🦷
      </div>
      <h1 className="text-2xl font-bold text-ink">系解通</h1>
      <p className="text-ink-2">系统解剖学复习助手 · 工程初始化完成（S0.2）</p>
    </main>
  )
}
