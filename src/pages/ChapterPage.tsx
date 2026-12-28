import { Link, Navigate, useParams } from 'react-router-dom'
import { ChevronRight, Star } from 'lucide-react'
import { Card, Pill, TopBar } from '../components/ui'
import { getCardsByChapter, getCardsBySection, getChapter } from '../content'

// 章节页：某章下面的节列表，每节列出知识卡
export default function ChapterPage() {
  const { chapterId } = useParams()
  const ch = getChapter(chapterId ?? '')
  if (!ch) return <Navigate to="/knowledge" replace />

  const total = getCardsByChapter(ch.id).length

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title={ch.title} />
      <p className="mb-3 text-sm text-ink-2">
        共 {ch.sections.length} 节 · {total} 张知识卡
      </p>

      <div className="grid gap-3 md:grid-cols-2 md:items-start">
        {ch.sections.map((sec) => {
          const cards = getCardsBySection(ch.id, sec.id)
          return (
            <Card key={sec.id}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-ink">{sec.title}</p>
                <span className="shrink-0 text-xs text-ink-3">{cards.length > 0 ? `${cards.length} 张卡` : '暂无内容'}</span>
              </div>
              {cards.length > 0 && (
                <div className="mt-2.5 grid gap-2">
                  {cards.map((c) => (
                    <Link
                      key={c.id}
                      to={`/knowledge/card/${c.id}`}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-bg px-3 py-2.5 transition-colors active:bg-line/60"
                    >
                      <span className="min-w-0 flex-1 text-sm font-medium text-ink">{c.title}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        {c.oral && <Pill tone="pink">口腔</Pill>}
                        {c.teacherStar && (
                          <Pill tone="cream">
                            <Star size={11} /> 老师
                          </Pill>
                        )}
                        <ChevronRight size={16} className="text-ink-3" />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
