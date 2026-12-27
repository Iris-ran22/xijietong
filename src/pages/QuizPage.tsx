import { Brain, CalendarHeart, ClipboardList, ListChecks, Shuffle, Star, Timer } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'

// S0.4 界面骨架：仅展示刷题页的练习模式入口，功能在 S2.3/S2.4 实现
const MODES = [
  { Icon: ListChecks, title: '章节练习', tone: 'bg-mint/70' },
  { Icon: Shuffle, title: '随机练习', tone: 'bg-sky/70' },
  { Icon: CalendarHeart, title: '每日一练', tone: 'bg-lavender/60' },
  { Icon: ClipboardList, title: '错题本', tone: 'bg-coral/70' },
  { Icon: Star, title: '收藏夹', tone: 'bg-cream/80' },
  { Icon: Timer, title: '模拟考', tone: 'bg-pink/70' },
  { Icon: Brain, title: '背题模式', tone: 'bg-mint/70' },
] as const

export default function QuizPage() {
  return (
    <>
      <PageHeader title="刷题" subtitle="刷题 · 即时解析 · 错题本" />

      <section className="mb-4 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
        <p className="font-semibold text-ink">练习模式</p>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
          题型：单选 / 多选 / 判断 / 填空 / 名词解释 / 简答。名词解释的标准答案显示教材原文；答完立即看解析。
        </p>
        <p className="mt-3 inline-block rounded-full bg-cream/70 px-3 py-1 text-xs text-ink-2">
          界面骨架 · 功能将在 S2 上线，内容在 S5 导入
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {MODES.map(({ Icon, title, tone }) => (
          <div key={title} className="flex items-center gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${tone} text-ink`}>
              <Icon size={20} strokeWidth={1.9} />
            </span>
            <span className="font-semibold text-ink">{title}</span>
          </div>
        ))}
      </div>
    </>
  )
}
