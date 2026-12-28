import { NavLink, Outlet } from 'react-router-dom'
import { BookOpen, SquarePen, Sun, UserRound } from 'lucide-react'
import TabBar from './TabBar'

const TABS = [
  { to: '/today', label: '今日', desc: '今日任务 · 复习计划 · 打卡', Icon: Sun },
  { to: '/quiz', label: '刷题', desc: '题库 · 模拟考 · 错题本 · 实物复习', Icon: SquarePen },
  { to: '/knowledge', label: '知识', desc: '知识卡 · 搜索 · 3D 人体模型', Icon: BookOpen },
  { to: '/me', label: '我的', desc: '统计 · 设置 · 安装 · 关于', Icon: UserRound },
] as const

/**
 * 应用外壳
 * - 手机 / 平板：居中最大 480px，底部固定 4 标签导航
 * - 电脑（≥1024px）：左侧固定侧边导航 + 右侧宽内容区（页面内再做多列布局）
 */
export default function AppShell() {
  return (
    <div className="min-h-dvh bg-bg lg:flex">
      {/* 电脑端左侧导航 */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface/85 px-4 py-6 backdrop-blur lg:flex">
        <div className="mb-8 flex items-center gap-2.5 px-2">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-mint to-sky text-2xl shadow-[var(--shadow-card)]">
            🦷
          </span>
          <div>
            <p className="text-lg leading-tight font-bold text-ink">系解通</p>
            <p className="text-[11px] text-ink-3">系统解剖学复习助手</p>
          </div>
        </div>
        <nav aria-label="主导航" className="grid gap-1.5">
          {TABS.map(({ to, label, desc, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-3.5 py-3 transition-colors ${
                  isActive ? 'bg-primary-soft text-primary' : 'text-ink-2 hover:bg-bg'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                      isActive ? 'bg-primary text-white' : 'bg-bg text-ink-2'
                    }`}
                  >
                    <Icon size={19} strokeWidth={isActive ? 2.3 : 1.9} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold">{label}</span>
                    <span className="block truncate text-[11px] text-ink-3">{desc}</span>
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-2 text-[11px] leading-relaxed text-ink-3">
          <p>免费 · 无广告 · 不注册</p>
          <p className="mt-1">作者：李苒（口腔存济 2604 班）</p>
          <p>微信：RRomantic_Iris</p>
        </div>
      </aside>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col lg:ml-60 lg:max-w-none">
        <main className="flex-1 px-4 lg:px-8">
          <div className="mx-auto w-full pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:max-w-6xl lg:pb-10">
            <Outlet />
          </div>
        </main>
        <div className="lg:hidden">
          <TabBar />
        </div>
      </div>
    </div>
  )
}
