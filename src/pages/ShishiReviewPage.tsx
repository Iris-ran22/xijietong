// 系解通 · 实物复习（看图认结构）——直接看，不做题、不填空
// 内容来自老师《实物复习》83 页幻灯片（封面、结尾页除外共 81 帧），图片 + 结构名单直接展示
import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Card, EmptyState, Pill, TopBar } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import { getChapter, getSection, getShishiQuestions } from '../content'

export default function ShishiReviewPage() {
  const all = useMemo(() => getShishiQuestions(), [])
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter((x) => {
      const ans = typeof x.answer === 'string' ? x.answer : ''
      return x.stem.toLowerCase().includes(q) || ans.toLowerCase().includes(q) || String(x.id).includes(q)
    })
  }, [all, query])

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10">
      <TopBar title="实物复习 · 看图认结构" />

      <Card className="mb-3">
        <p className="text-sm font-semibold text-ink">共 {all.length} 张标本图 · 直接看图对照，不用做题</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-2">
          来自老师《实物复习》83 页幻灯片（除封面和结束页），左边是标本/模型照片，右边是这张图要认出（或老师写的“各标号”）的结构。看图时自己先在心里指一遍，再对照文字看名称；可搜索结构名快速找到对应页。
        </p>
      </Card>

      <div className="mb-4 flex h-11 items-center gap-2 rounded-full bg-surface px-4 shadow-[var(--shadow-card)]">
        <Search size={18} className="shrink-0 text-ink-3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索结构名（如：下颌骨、肾小盏、前囟）"
          aria-label="搜索实物复习结构"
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

      {filtered.length === 0 ? (
        <EmptyState emoji="🔍" title="没有找到相关内容" description="换个结构名试试，比如：下颌骨、肾小盏、前囟" />
      ) : (
        <div className="grid gap-4">
          {filtered.map((q) => {
            const ch = getChapter(q.chapter)
            const sec = getSection(q.chapter, q.section)
            const frameNo = String(q.id).replace('q-ss-', '').padStart(2, '0')
            const ans = typeof q.answer === 'string' ? q.answer : ''
            return (
              <Card key={q.id}>
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <Pill tone="lavender">第 {frameNo} 帧</Pill>
                  <span className="text-xs text-ink-3">
                    {ch?.title}
                    {sec ? ` · ${sec.title}` : ''}
                  </span>
                </div>
                {q.image && (
                  <img
                    src={`${import.meta.env.BASE_URL}${q.image.replace(/^\/+/, '')}`}
                    alt={`实物复习第 ${frameNo} 帧`}
                    loading="lazy"
                    className="mb-2.5 w-full rounded-2xl border border-line bg-bg object-contain"
                  />
                )}
                <div className="rounded-2xl bg-bg px-3.5 py-3">
                  <p className="mb-1 text-xs font-bold text-primary">识别结构 / 对照答案</p>
                  <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">
                    <Highlight text={ans} query={query} />
                  </p>
                </div>
                {q.explanation.记忆提示 && (
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    <span className="font-semibold">辨认提示：</span>
                    {q.explanation.记忆提示}
                  </p>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
