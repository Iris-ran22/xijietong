import { NavLink } from 'react-router-dom'
import { BookOpen, SquarePen, Sun, UserRound } from 'lucide-react'

const TABS = [
  { to: '/today', label: '今日', Icon: Sun },
  { to: '/quiz', label: '刷题', Icon: SquarePen },
  { to: '/knowledge', label: '知识', Icon: BookOpen },
  { to: '/me', label: '我的', Icon: UserRound },
] as const

/** 底部导航：今日 / 刷题 / 知识 / 我的（规范见 docs/03 第四节） */
export default function TabBar() {
  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-1/2 z-20 w-full max-w-[480px] -translate-x-1/2 border-t border-line bg-surface/95 backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="grid h-14 grid-cols-4">
        {TABS.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                  isActive ? 'font-semibold text-primary' : 'text-ink-3'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-primary-soft' : ''
                    }`}
                  >
                    <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
