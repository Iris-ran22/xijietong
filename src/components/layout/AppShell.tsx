import { Outlet } from 'react-router-dom'
import TabBar from './TabBar'

/** 应用外壳：居中最大 480px，内容区可滚动，底部固定 4 标签导航 */
export default function AppShell() {
  return (
    <div className="min-h-dvh bg-bg">
      <div className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col">
        <main
          className="flex-1 px-4"
          style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom))' }}
        >
          <Outlet />
        </main>
        <TabBar />
      </div>
    </div>
  )
}
