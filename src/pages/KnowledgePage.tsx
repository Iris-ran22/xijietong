import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Box, ChevronRight, Search, X } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import { Card, EmptyState, Pill } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import { ALL_CARDS, CHAPTERS, getCardsByChapter, getChapter, getSection, isDemoCard, searchCards } from '../content'
import { useKnowledgeState } from '../features/knowledge/useKnowledgeState'
import { loadStructureIndex } from '../features/anatomy3d/structureMatch'
import { MODEL_PACKAGES } from '../features/anatomy3d/modelRegistry'

// 在知识卡正文里找搜索词第一次出现的位置，截取前后一小段作为片段（没有则返回 null）
function matchSnippet(card: { title: string; summary: string; holistic: string; understanding: string; mnemonic?: { 口诀?: string; 逐句解释?: string[] }; local?: object }, q: string): string | null {
  if (!q) return null
  const fields = [
    card.summary,
    card.holistic,
    card.understanding,
    card.mnemonic?.口诀 ?? '',
    ...(card.mnemonic?.逐句解释 ?? []),
    ...Object.values((card.local ?? {}) as Record<string, string | undefined>).filter((v): v is string => !!v),
  ]
  const lq = q.toLowerCase()
  for (const f of fields) {
    const idx = f.toLowerCase().indexOf(lq)
    if (idx >= 0) {
      const start = Math.max(0, idx - 18)
      const end = Math.min(f.length, idx + q.length + 22)
      return (start > 0 ? '…' : '') + f.slice(start, end) + (end < f.length ? '…' : '')
    }
  }
  return null
}

// 知识首页：搜索 + 章节目录（每章带掌握进度条）
export default function KnowledgePage() {
  // 搜索词同时存在本地状态（输入框即时响应）和地址栏 ?q= 里：
  // 进 3D 模型 / 知识卡再返回时，搜索词、搜索结果都还在，不用重新搜
  const [sp, setSp] = useSearchParams()
  const [query, setQueryState] = useState(() => sp.get('q') ?? '')
  const setQuery = useCallback(
    (v: string) => {
      // 主动改搜索词时清掉旧的滚动位置记录
      setQueryState((prev) => {
        if (v !== prev) sessionStorage.removeItem('xjt:knowledge-scroll')
        return v
      })
      setSp(v ? { q: v } : {}, { replace: true })
    },
    [setSp],
  )
  // 地址栏 q 被外部改变（如前进/后退或直接打开链接）时同步到输入框
  useEffect(() => {
    const cur = sp.get('q') ?? ''
    setQueryState((prev) => (prev === cur ? prev : cur))
  }, [sp])
  const [structHits, setStructHits] = useState<{ pkg: string; node: string; zh: string }[]>([])
  const [hitsReady, setHitsReady] = useState(false)
  const { states, load } = useKnowledgeState()

  useEffect(() => {
    load()
  }, [load])

  // 记住搜索结果的滚动位置：只在离开页面（卸载）时保存，返回后恢复
  const queryRef = useRef(query)
  queryRef.current = query
  useEffect(() => {
    return () => {
      if (queryRef.current.trim()) sessionStorage.setItem('xjt:knowledge-scroll', String(window.scrollY))
    }
  }, [])

  // 搜索时同时查 3D 模型里的结构名（中文/候选名）
  useEffect(() => {
    setHitsReady(false)
    const q = query.trim()
    if (!q) {
      setStructHits([])
      setHitsReady(true)
      return
    }
    let alive = true
    loadStructureIndex().then((idx) => {
      if (!alive) return
      const seen = new Set<string>()
      const out: { pkg: string; node: string; zh: string }[] = []
      const keys = Object.keys(idx)
        .filter((key) => key.includes(q) || (q.length >= 2 && q.includes(key)))
        .sort((a, b) => Number(b === q) - Number(a === q) || b.length - a.length)
      for (const key of keys) {
        for (const [pkg, node, zh] of idx[key]) {
          if (!MODEL_PACKAGES.some((m) => m.id === pkg)) continue
          const kk = pkg + '|' + node
          if (seen.has(kk)) continue
          seen.add(kk)
          out.push({ pkg, node, zh })
          if (out.length >= 10) break
        }
        if (out.length >= 10) break
      }
      setStructHits(out)
      setHitsReady(true)
    })
    return () => {
      alive = false
    }
  }, [query])

  const results = useMemo(() => searchCards(query), [query])

  // 从 3D/知识卡返回时，等搜索结果出来后恢复刚才的滚动位置（只恢复一次）
  const restoredScroll = useRef(false)
  useEffect(() => {
    if (restoredScroll.current || !query.trim() || !hitsReady) return
    if (structHits.length === 0 && results.length === 0) return
    restoredScroll.current = true
    const saved = Number(sessionStorage.getItem('xjt:knowledge-scroll') || 0)
    if (saved > 0) {
      // 等结果列表渲染出来后再滚动
      requestAnimationFrame(() => window.scrollTo(0, saved))
    }
  }, [hitsReady, structHits, results, query])

  const searching = query.trim().length > 0
  const onlyDemo = ALL_CARDS.every(isDemoCard)

  return (
    <>
      <PageHeader title="知识" subtitle="知识点 · 口诀 · 五大记忆视角" />

      <Link
        to="/anatomy3d"
        className="mb-3 block"
        onMouseEnter={() => void import('./Anatomy3DPage')}
        onTouchStart={() => void import('./Anatomy3DPage')}
      >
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
        results.length > 0 || structHits.length > 0 ? (
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {structHits.length > 0 && (
              <div className="grid gap-2 lg:col-span-2">
                <p className="text-xs font-semibold text-ink-2">3D 模型中的相关结构（{structHits.length}）· 点开看它在模型中的位置</p>
                {structHits.map((h) => (
                  <div key={h.pkg + h.node} className="flex items-center gap-2 rounded-2xl bg-surface px-3 py-2 shadow-[var(--shadow-card)]">
                    <Link to={`/anatomy3d?pkg=${h.pkg}&node=${encodeURIComponent(h.node)}`} className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lavender/50 text-ink">
                        <Box size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold text-ink"><Highlight text={h.zh} query={query} /></span>
                        <span className="block text-[11px] text-ink-3">看它在 3D 模型中的位置</span>
                      </span>
                    </Link>
                    <Link to={`/anatomy3d?pkg=${h.pkg}&node=${encodeURIComponent(h.node)}&isolate=1`} className="flex h-9 shrink-0 items-center rounded-full bg-primary-soft px-3 text-xs font-semibold text-primary active:scale-95">
                      只看它
                    </Link>
                  </div>
                ))}
              </div>
            )}
            {results.length > 0 && (
              <>
                <p className="text-xs text-ink-3">找到 {results.length} 张知识卡</p>
                {results.map((card) => {
              const ch = getChapter(card.chapter)
              const sec = getSection(card.chapter, card.section)
              return (
                <Link key={card.id} to={`/knowledge/card/${card.id}${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`} className="block">
                  <Card accent={ch?.color}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-ink"><Highlight text={card.title} query={query} /></p>
                      <ChevronRight size={18} className="shrink-0 text-ink-3" />
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      {ch?.title}
                      {sec ? ` · ${sec.title}` : ''}
                    </p>
                    {!card.title.toLowerCase().includes(query.trim().toLowerCase()) && (() => { const sn = matchSnippet(card, query.trim()); return sn ? <p className="mt-1 text-xs leading-relaxed text-ink-2"><Highlight text={sn} query={query} /></p> : null })()}
                    {isDemoCard(card) && (
                      <Pill tone="neutral" className="mt-1.5">
                        示例
                      </Pill>
                    )}
                  </Card>
                </Link>
              )
                })}
              </>
            )}
          </div>
        ) : (
          <EmptyState emoji="🔍" title="没有找到相关内容" description="换个关键词试试（可搜知识点、口诀或部位名，如：下颌骨、二尖瓣）" />
        )
      ) : (
        <>
          {onlyDemo && (
            <p className="mb-3 rounded-2xl bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
              当前只有占位"示例"卡片，用来测试界面；真实知识点会在 S5 从老师的资料和教材整理后上线。
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* 实验要点（ch8）统一放在「刷题」页的「实验要点」入口，知识页章节目录不单列 */}
            {CHAPTERS.filter((ch) => ch.id !== 'ch8').map((ch) => {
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
