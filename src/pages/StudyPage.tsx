import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, X } from 'lucide-react'
import { Card, EmptyState, Pill, TextbookQuote, TopBar } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import { CHAPTERS, QUIZ_QUESTIONS, getCard, isDemoQuestion, searchQuestions } from '../content'
import { describeAnswer } from '../lib/quizLogic'
import { TYPE_LABEL } from '../features/quiz/labels'

// 背题模式：先看题目、答案和解析（不判分），适合考前快速过一遍
// 支持 ?q=关键词 只看含关键词的题目集合（从知识页搜索结果进来），&focus=题目id 定位到某一道
export default function StudyPage() {
  const [sp] = useSearchParams()
  const navigate = useNavigate()
  const searchQ = sp.get('q')?.trim() ?? ''
  const focusId = sp.get('focus') ?? ''
  const [chapter, setChapter] = useState<string>('all')
  const chaptersWithQ = useMemo(() => CHAPTERS.filter((c) => c.id !== 'ch8' && QUIZ_QUESTIONS.some((q) => q.chapter === c.id)), [])
  const list = useMemo(() => {
    if (searchQ) return searchQuestions(searchQ)
    return chapter === 'all' ? QUIZ_QUESTIONS : QUIZ_QUESTIONS.filter((q) => q.chapter === chapter)
  }, [chapter, searchQ])

  // 从知识页点具体某道题进来：滚到这道题并圈出来
  useEffect(() => {
    if (!searchQ || !focusId) return
    const t = window.setTimeout(() => {
      const el = document.getElementById(`study-q-${focusId}`)
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 76
        window.scrollTo(0, Math.max(0, y))
      }
    }, 150)
    return () => window.clearTimeout(t)
  }, [searchQ, focusId, list.length])

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10 lg:max-w-4xl">
      <TopBar title={searchQ ? '含关键词的题目' : '背题模式'} />

      {searchQ ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-cream/70 px-3.5 py-2.5 text-sm text-ink-2">
          <span className="min-w-0 leading-relaxed">
            搜索「<span className="font-bold" style={{ color: '#D64545' }}>{searchQ}</span>」：含关键词的题目{' '}
            <b className="text-ink">{list.length}</b> 道（先看答案和解析，不判分、不进错题本）
          </span>
          <button
            type="button"
            onClick={() => navigate('/quiz/study', { replace: true })}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-surface px-3 text-xs font-semibold text-ink-2 active:scale-95"
          >
            <X size={14} /> 清除
          </button>
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-2">先看答案和解析，不判分、不进错题本。共 {list.length} 题。</p>

          {/* 章节筛选 */}
          <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ id: 'all', title: '全部' }, ...chaptersWithQ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChapter(c.id)}
                className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
                  chapter === c.id ? 'bg-primary text-white shadow-[var(--shadow-card)]' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)]'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </>
      )}

      {list.length === 0 ? (
        <EmptyState
          emoji="📖"
          title={searchQ ? `没有找到含「${searchQ}」的题目` : '这个范围还没有题目'}
          description={searchQ ? '换个关键词试试' : '换个章节试试'}
        />
      ) : (
        <div className="grid gap-4">
          {list.map((q, i) => {
            const children = q.knowledgeIds
              ?.map((kid) => ({ kid, k: getCard(kid) }))
              .filter((x): x is { kid: string; k: NonNullable<ReturnType<typeof getCard>> } => !!x.k)
            const focused = !!focusId && q.id === focusId
            return (
              <Card
                key={q.id}
                id={`study-q-${q.id}`}
                className="!p-0"
                style={focused ? { boxShadow: '0 0 0 2px var(--color-primary), var(--shadow-card)' } : undefined}
              >
                <div className="border-b border-line px-4 py-3.5">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-ink-3">第 {i + 1} 题</span>
                    <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
                    {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
                    {q.tags?.includes('口腔重点') && <Pill tone="pink">口腔重点</Pill>}
                  </div>
                  <p className="text-[15px] leading-relaxed font-medium whitespace-pre-line text-ink">
                    <Highlight text={q.stem} query={searchQ} />
                  </p>
                  {q.options && (
                    <ul className="mt-2 grid gap-1 text-sm text-ink-2">
                      {q.options.map((o) => (
                        <li key={o}>
                          <Highlight text={o} query={searchQ} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="grid gap-3 px-4 py-3.5">
                  <div className="rounded-2xl bg-primary-soft/70 p-3.5">
                    <p className="mb-1 text-xs font-semibold text-primary">
                      参考答案{q.type === 'term' || q.type === 'short' ? '（教材原文整理）' : ''}
                    </p>
                    <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">
                      <Highlight text={describeAnswer(q)} query={searchQ} />
                    </p>
                  </div>
                  <TextbookQuote q={q} query={searchQ} />
                  <div>
                    <div className="mb-1 flex items-center gap-1.5">
                      <BookOpen size={14} className="text-primary" />
                      <p className="text-xs font-bold text-ink-2">解析</p>
                    </div>
                    <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">
                      <Highlight text={q.explanation.正确理由} query={searchQ} />
                    </p>
                    {q.explanation.错项辨析 && (
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">错项辨析：</span>
                        <Highlight text={q.explanation.错项辨析} query={searchQ} />
                      </p>
                    )}
                    {q.explanation.记忆提示 && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">记忆提示：</span>
                        <Highlight text={q.explanation.记忆提示} query={searchQ} />
                      </p>
                    )}
                    {q.explanation.临床联系 && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">临床联系：</span>
                        <Highlight text={q.explanation.临床联系} query={searchQ} />
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                    <span className="text-xs text-ink-3">
                      来源：{q.source}
                      {isDemoQuestion(q) ? ' · 示例' : ''}
                    </span>
                    {children?.map(({ kid, k }) => (
                      <Link
                        key={kid}
                        to={`/knowledge/card/${kid}`}
                        className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary"
                      >
                        相关知识点：{k.title}
                      </Link>
                    ))}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
