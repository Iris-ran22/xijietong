import { BookOpen, Search } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'

// S0.4 界面骨架：展示知识页结构（搜索 + 5 个记忆视角 + 章节入口），功能在 S2.2 实现
const LENSES = [
  { name: '模块总结', desc: '本章框架、必考点、难点、易混对比', tone: 'bg-mint/70' },
  { name: '整体记忆', desc: '整章骨架串联，先见森林再见树木', tone: 'bg-sky/70' },
  { name: '理解性记忆', desc: '讲清"为什么"：结构决定功能、命名逻辑', tone: 'bg-lavender/60' },
  { name: '口诀记忆', desc: '押韵口诀 + 逐句解释，好背不忘', tone: 'bg-cream/80' },
  { name: '局部记忆', desc: '位置 / 形态 / 毗邻 / 血供神经 / 临床 / 标本辨认', tone: 'bg-pink/70' },
] as const

const CHAPTERS = ['绪论', '运动系统', '内脏学', '脉管系统', '感觉器', '神经系统', '内分泌系统']

export default function KnowledgePage() {
  return (
    <>
      <PageHeader title="知识" subtitle="知识点 · 口诀 · 五大记忆视角" />

      <div className="mb-4 flex h-11 items-center gap-2 rounded-full bg-surface px-4 shadow-[var(--shadow-card)]">
        <Search size={18} className="shrink-0 text-ink-3" />
        <span className="text-sm text-ink-3">搜索知识点、口诀（S2.2 上线）</span>
      </div>

      <div className="mb-4 grid gap-3">
        {LENSES.map(({ name, desc, tone }) => (
          <div key={name} className="flex items-center gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <span className={`h-9 w-1.5 shrink-0 rounded-full ${tone}`} />
            <div className="min-w-0">
              <p className="font-semibold text-ink">{name}</p>
              <p className="text-[13px] leading-snug text-ink-2">{desc}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
        <div className="mb-2 flex items-center gap-2">
          <BookOpen size={18} className="text-primary" />
          <p className="font-semibold text-ink">章节目录（按人卫第 10 版）</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CHAPTERS.map((c) => (
            <span key={c} className="rounded-full bg-bg px-3 py-1 text-[13px] text-ink-2">
              {c}
            </span>
          ))}
        </div>
        <p className="mt-3 inline-block rounded-full bg-cream/70 px-3 py-1 text-xs text-ink-2">
          界面骨架 · 章节内容将在 S5 从资料导入
        </p>
      </section>
    </>
  )
}
