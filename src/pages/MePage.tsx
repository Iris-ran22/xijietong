import { Link } from 'react-router-dom'
import { CalendarHeart, ChartColumn, ChevronRight, Download, Info, Settings, Smartphone } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'

// 我的页：统计入口 + 设置项（设置功能在 S3.6 接入）
const ITEMS = [
  { Icon: ChartColumn, title: '学习统计', desc: '正确率、各章掌握度、专注时长、打卡记录', tone: 'bg-sky/70', to: '/stats' },
  { Icon: CalendarHeart, title: '考试日期', desc: '用于倒计时与复习计划', tone: 'bg-mint/70' },
  { Icon: Settings, title: '学习设置', desc: '每日新学/复习上限、打卡目标、提醒时间', tone: 'bg-lavender/60' },
  { Icon: Download, title: '数据备份与恢复', desc: '导出 / 导入学习记录，换手机不丢', tone: 'bg-sky/70' },
  { Icon: Smartphone, title: '安装到手机', desc: '安卓、iPhone 添加到主屏幕的图文教程', tone: 'bg-pink/70' },
  { Icon: Info, title: '关于系解通', desc: '内容来源、开源模型署名、免责声明', tone: 'bg-cream/80' },
] as const

export default function MePage() {
  return (
    <>
      <PageHeader title="我的" subtitle="设置 · 数据 · 关于" />

      <section className="mb-4 flex items-center gap-4 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
        <div className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-3xl">🦷</div>
        <div>
          <p className="text-lg font-bold text-ink">同学</p>
          <p className="text-[13px] text-ink-2">学习记录只保存在这台手机上</p>
        </div>
      </section>

      <ul className="overflow-hidden rounded-[20px] bg-surface shadow-[var(--shadow-card)]">
        {ITEMS.map((item) => {
          const { Icon, title, desc, tone } = item
          const inner = (
            <>
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone} text-ink`}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{title}</span>
                <span className="block truncate text-xs text-ink-2">{desc}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-ink-3" />
            </>
          )
          return (
            <li key={title} className="border-b border-line last:border-b-0">
              {'to' in item && item.to ? (
                <Link to={item.to} className="flex items-center gap-3 px-4 py-3.5 active:bg-line/40">
                  {inner}
                </Link>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3.5">{inner}</div>
              )}
            </li>
          )
        })}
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
