import { CalendarHeart, Flame, Sparkles, Timer } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'

// S0.4 界面骨架：仅展示今日页将包含的模块，功能在 S3 实现
const PLANS = [
  { Icon: CalendarHeart, title: '考试倒计时', desc: '在设置里填考试日期，首页显示倒计时，复习计划自动调整', tone: 'bg-mint/70' },
  { Icon: Sparkles, title: '今日任务', desc: '到期的复习卡片、错题和建议新学的内容会出现在这里', tone: 'bg-lavender/60' },
  { Icon: Flame, title: '每日打卡', desc: '完成任务后盖章，记录连续打卡天数和徽章', tone: 'bg-pink/70' },
  { Icon: Timer, title: '番茄钟', desc: '25 分钟专注 + 5 分钟休息，专注时长计入统计', tone: 'bg-sky/70' },
] as const

export default function TodayPage() {
  return (
    <>
      <PageHeader title="今日" subtitle="系解通 · 每天进步一点点" />

      <section className="mb-4 rounded-[20px] bg-gradient-to-br from-mint via-mint/60 to-sky p-5 shadow-[var(--shadow-card)]">
        <p className="text-sm text-ink/70">你好，同学 👋</p>
        <p className="mt-1 text-lg font-bold text-ink">今天也要和系解通一起加油</p>
        <p className="mt-3 inline-block rounded-full bg-white/70 px-3 py-1 text-xs text-ink-2">
          界面骨架 · 功能将在 S3 上线
        </p>
      </section>

      <div className="grid gap-3">
        {PLANS.map(({ Icon, title, desc, tone }) => (
          <div key={title} className="flex items-center gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${tone} text-ink`}>
              <Icon size={22} strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink">{title}</p>
              <p className="text-[13px] leading-snug text-ink-2">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
