import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Card, Pill, TopBar } from '../components/ui'
import { getCardsByChapter } from '../content'

// 实验要点：老师《人体解剖学实验任务单》九个实验的观察要点
// 入口放在「刷题」页背题模式右边那一块；知识页的章节目录里不再单列
export default function ExperimentPage() {
  const cards = getCardsByChapter('ch8')

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10 lg:max-w-4xl">
      <TopBar title="实验要点" />
      <p className="mb-3 text-sm text-ink-2">
        老师《人体解剖学实验任务单》9 个实验的观察要点 · 点开看完整知识卡（五个记忆视角）
      </p>

      <div className="grid gap-3 md:grid-cols-2 md:items-start">
        {cards.map((c) => (
          <Link key={c.id} to={`/knowledge/card/${c.id}`} className="block">
            <Card accent="sky">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-ink">{c.title.replace(/^实验要点\s*·\s*/, '')}</p>
                <ChevronRight size={18} className="mt-0.5 shrink-0 text-ink-3" />
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{c.summary}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {c.oral && <Pill tone="pink">口腔</Pill>}
                {c.teacherStar && <Pill tone="cream">老师任务单</Pill>}
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
