import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import { Card, EmptyState, Pill, TopBar } from '../components/ui'
import { CHAPTERS, QUIZ_QUESTIONS, getCard, isDemoQuestion } from '../content'
import { describeAnswer } from '../lib/quizLogic'
import { TYPE_LABEL } from '../features/quiz/labels'

// 背题模式：先看题目、答案和解析（不判分），适合考前快速过一遍
export default function StudyPage() {
  const [chapter, setChapter] = useState<string>('all')
  const chaptersWithQ = useMemo(() => CHAPTERS.filter((c) => QUIZ_QUESTIONS.some((q) => q.chapter === c.id)), [])
  const list = useMemo(
    () => (chapter === 'all' ? QUIZ_QUESTIONS : QUIZ_QUESTIONS.filter((q) => q.chapter === chapter)),
    [chapter],
  )

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title="背题模式" />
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

      {list.length === 0 ? (
        <EmptyState emoji="📖" title="这个范围还没有题目" description="换个章节试试" />
      ) : (
        <div className="grid gap-4">
          {list.map((q, i) => {
            const children = q.knowledgeIds
              ?.map((kid) => ({ kid, k: getCard(kid) }))
              .filter((x): x is { kid: string; k: NonNullable<ReturnType<typeof getCard>> } => !!x.k)
            return (
              <Card key={q.id} className="!p-0">
                <div className="border-b border-line px-4 py-3.5">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-ink-3">第 {i + 1} 题</span>
                    <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
                    {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
                    {q.tags?.includes('口腔重点') && <Pill tone="pink">口腔重点</Pill>}
                  </div>
                  <p className="text-[15px] leading-relaxed font-medium whitespace-pre-line text-ink">{q.stem}</p>
                  {q.options && (
                    <ul className="mt-2 grid gap-1 text-sm text-ink-2">
                      {q.options.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="grid gap-3 px-4 py-3.5">
                  <div className="rounded-2xl bg-primary-soft/70 p-3.5">
                    <p className="mb-1 text-xs font-semibold text-primary">
                      {q.textbookQuote ? `教材原文 · ${q.textbookQuote.出处} · ${q.textbookQuote.核对状态}` : '答案'}
                    </p>
                    <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{describeAnswer(q)}</p>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center gap-1.5">
                      <BookOpen size={14} className="text-primary" />
                      <p className="text-xs font-bold text-ink-2">解析</p>
                    </div>
                    <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{q.explanation.正确理由}</p>
                    {q.explanation.错项辨析 && (
                      <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">错项辨析：</span>
                        {q.explanation.错项辨析}
                      </p>
                    )}
                    {q.explanation.记忆提示 && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">记忆提示：</span>
                        {q.explanation.记忆提示}
                      </p>
                    )}
                    {q.explanation.临床联系 && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-2">
                        <span className="font-semibold">临床联系：</span>
                        {q.explanation.临床联系}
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
