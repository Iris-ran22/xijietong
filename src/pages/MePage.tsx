import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarHeart, ChartColumn, ChevronRight, DatabaseBackup, Info, Settings, Smartphone } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import * as repo from '../db/repositories'
import type { SettingsRecord } from '../db/schema'
import { diffDays, toDateKey } from '../lib/dates'

const ITEMS = [
  { Icon: ChartColumn, title: '学习统计', desc: '正确率、各章掌握度、专注时长、打卡记录', tone: 'bg-sky/70', to: '/stats' },
  { Icon: Settings, title: '学习设置', desc: '昵称、考试日期、每日上限、打卡目标、提醒时间', tone: 'bg-lavender/60', to: '/settings' },
  { Icon: DatabaseBackup, title: '数据备份与恢复', desc: '导出 / 导入学习记录，换手机不丢', tone: 'bg-mint/70', to: '/backup' },
  { Icon: Smartphone, title: '安装到手机', desc: '安卓、iPhone 添加到主屏幕的步骤', tone: 'bg-pink/70', to: '/install' },
  { Icon: Info, title: '关于系解通', desc: '内容来源、开源模型署名、免责声明', tone: 'bg-cream/80', to: '/about' },
] as const

// 我的：个人卡 + 统计/设置/备份/安装/关于 入口
export default function MePage() {
  const [settings, setSettings] = useState<SettingsRecord | null>(null)

  useEffect(() => {
    void repo.getSettings().then(setSettings)
  }, [])

  const examText = (() => {
    if (!settings) return ''
    if (!settings.examDate) return '还没填考试日期'
    const d = diffDays(toDateKey(), settings.examDate)
    if (d > 0) return `距考试还有 ${d} 天`
    if (d === 0) return '今天考试，加油！'
    return `考试已过 ${-d} 天`
  })()

  return (
    <>
      <PageHeader title="我的" subtitle="统计 · 设置 · 数据 · 关于" />

      <section className="mb-4 flex items-center gap-4 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-3xl">🦷</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold text-ink">{settings?.nickname ?? '同学'}</p>
          <p className="flex items-center gap-1 text-[13px] text-ink-2">
            <CalendarHeart size={13} className="shrink-0 text-primary" /> {examText || '加载中…'}
          </p>
          <p className="text-xs text-ink-3">学习记录只保存在这台手机上</p>
        </div>
      </section>

      <ul className="overflow-hidden rounded-[20px] bg-surface shadow-[var(--shadow-card)]">
        {ITEMS.map(({ Icon, title, desc, tone, to }) => (
          <li key={title} className="border-b border-line last:border-b-0">
            <Link to={to} className="flex items-center gap-3 px-4 py-3.5 active:bg-line/40">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone} text-ink`}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{title}</span>
                <span className="block truncate text-xs text-ink-2">{desc}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-ink-3" />
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-center text-xs text-ink-3">系解通 v0.1.0</p>
      {import.meta.env.DEV && (
        <p className="mt-1 text-center text-xs">
          <a href="#/preview" className="text-primary underline-offset-2 hover:underline">
            组件预览（仅开发时可见）
          </a>
        </p>
      )}
    </>
  )
}
