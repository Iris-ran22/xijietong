import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Box, ChevronRight, Search, X } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import { Card, EmptyState, Pill } from '../components/ui'
import { ALL_CARDS, CHAPTERS, getCardsByChapter, getChapter, getSection, isDemoCard, searchCards } from '../content'
import { useKnowledgeState } from '../features/knowledge/useKnowledgeState'

// 知识首页：搜索 + 章节目录（每章带掌握进度条）
export default function KnowledgePage() {
  const [query, setQuery] = useState('')
  const { states, load } = useKnowledgeState()

  useEffect(() => {
    load()
  }, [load])

  const results = useMemo(() => searchCards(query), [query])
  const searching = query.trim().length > 0
  const onlyDemo = ALL_CARDS.every(isDemoCard)

  return (
    <>
      <PageHeader title="知识" subtitle="知识点 · 口诀 · 五大记忆视角" />

      <Link to="/anatomy3d" className="mb-3 block">
        <Card accent="lavender">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-lavender/50 text-ink">
                <Box size={20} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  3D 人体模型 <Pill tone="lavender">Beta</Pill>
                </p>
                <p className="mt-0.5 text-xs text-ink-2">15 个模型包（骨骼·肌肉·内脏·心血管·神经·眼耳）：点选结构看说明，可关联知识卡与题目</p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ink-3" />
          </div>
        </Card>
      </Link>

      <div className="mb-4 flex h-11 items-center gap-2 rounded-full bg-surface px-4 shadow-[var(--shadow-card)]">
        <Search size={18} className="shrink-0 text-ink-3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索知识点、口诀（如：示例）"
          aria-label="搜索知识点"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
        />
        {query && (
          <button
            type="button"
            aria-label="清空搜索"
            onClick={() => setQuery('')}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-3 active:bg-line/60"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {searching ? (
        results.length > 0 ? (
          <div className="grid gap-3">
            <p className="text-xs text-ink-3">找到 {results.length} 张知识卡</p>
            {results.map((card) => {
              const ch = getChapter(card.chapter)
              const sec = getSection(card.chapter, card.section)
              return (
                <Link key={card.id} to={`/knowledge/card/${card.id}`} className="block">
                  <Card accent={ch?.color}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-ink">{card.title}</p>
                      <ChevronRight size={18} className="shrink-0 text-ink-3" />
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      {ch?.title}
                      {sec ? ` · ${sec.title}` : ''}
                    </p>
                    {isDemoCard(card) && (
                      <Pill tone="neutral" className="mt-1.5">
                        示例
                      </Pill>
                    )}
                  </Card>
                </Link>
              )
            })}
          </div>
        ) : (
          <EmptyState emoji="🔍" title="没有找到相关内容" description="换个关键词试试；正式知识点会在 S5 导入" />
        )
      ) : (
        <>
          {onlyDemo && (
            <p className="mb-3 rounded-2xl bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
              当前只有占位"示例"卡片，用来测试界面；真实知识点会在 S5 从老师的资料和教材整理后上线。
            </p>
          )}
          <div className="grid gap-3">
            {CHAPTERS.map((ch) => {
              const cards = getCardsByChapter(ch.id)
              const mastered = cards.filter((c) => (states[c.id]?.mastery ?? 0) >= 2).length
              const pct = cards.length > 0 ? mastered / cards.length : 0
              return (
                <Link key={ch.id} to={`/knowledge/chapter/${ch.id}`} className="block">
                  <Card accent={ch.color}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">{ch.title}</p>
                        <p className="mt-0.5 text-xs text-ink-2">
                          {ch.sections.length} 节 · {cards.length} 张知识卡
                          {cards.length > 0 ? ` · 已掌握 ${mastered}/${cards.length}` : ''}
                        </p>
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-ink-3" />
                    </div>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
                      <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct * 100}%` }} />
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
