// 系解通 · 实物复习（看图认结构）——直接看，不做题、不填空
// 内容来自老师《实物复习》83 页幻灯片（封面、结尾页除外共 81 帧），图片 + 结构名单直接展示
// 已做：搜索词/滚动位置记忆（离开再回来还在原处）、部分图片加视图提示（颅底内外面观、矢状面观）、去掉辨认提示、桌面端多列
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X, ZoomIn } from 'lucide-react'
import { Card, EmptyState, Pill, TopBar, toast } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import { getChapter, getSection, getShishiQuestions } from '../content'

const Q_KEY = 'xjt:shishi-q'
const POS_KEY = 'xjt:shishi-pos'

interface SavedPos {
  q: string
  id: string | null
  y: number
}

export default function ShishiReviewPage() {
  const all = useMemo(() => getShishiQuestions(), [])
  const [sp, setSp] = useSearchParams()
  // 搜索词同时存在本地状态和地址栏 ?q=，并用 sessionStorage 记一份：离开页面再回来还保留
  const [query, setQueryState] = useState(() => sp.get('q') ?? sessionStorage.getItem(Q_KEY) ?? '')
  // 参考对照图放大查看
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null)
  const queryRef = useRef(query)
  queryRef.current = query
  useEffect(() => {
    // 从 sessionStorage 恢复的搜索词，同步写回地址栏
    const cur = sp.get('q') ?? ''
    if (query && cur !== query) setSp({ q: query }, { replace: true })
    // 只在首次挂载时执行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!zoom) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoom])

  const setQuery = useCallback(
    (v: string) => {
      setQueryState(v)
      if (v) sessionStorage.setItem(Q_KEY, v)
      else sessionStorage.removeItem(Q_KEY)
      // 换了搜索词，旧的浏览位置作废，从顶部开始看
      sessionStorage.removeItem(POS_KEY)
      currentIdRef.current = null
      setSp(v ? { q: v } : {}, { replace: true })
      window.scrollTo({ top: 0 })
    },
    [setSp],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter((x) => {
      const ans = typeof x.answer === 'string' ? x.answer : ''
      return x.stem.toLowerCase().includes(q) || ans.toLowerCase().includes(q) || String(x.id).includes(q)
    })
  }, [all, query])

  // ── 滑动位置记忆：记住当前看到哪一帧，离开（切出去查东西/刷新/返回）再回来回到原处 ──
  const cardRefs = useRef(new Map<string, HTMLDivElement>())
  const currentIdRef = useRef<string | null>(null)
  const restoredRef = useRef(false)

  const pendingPos = useMemo<SavedPos | null>(() => {
    try {
      const raw = sessionStorage.getItem(POS_KEY)
      if (!raw) return null
      const pos = JSON.parse(raw) as SavedPos
      if (pos.q !== query) return null
      if (!pos.id && !pos.y) return null
      return pos
    } catch {
      return null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const savePos = useCallback(() => {
    try {
      const data: SavedPos = { q: queryRef.current, id: currentIdRef.current, y: window.scrollY }
      sessionStorage.setItem(POS_KEY, JSON.stringify(data))
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    let raf = 0
    let timer: number | undefined
    const compute = () => {
      // 选当前最靠近视口顶部的那张卡
      let bestId: string | null = null
      let bestTop = -Infinity
      for (const [id, el] of cardRefs.current) {
        const top = el.getBoundingClientRect().top
        if (top <= 110 && top > bestTop) {
          bestTop = top
          bestId = id
        }
      }
      if (!bestId && filtered.length > 0) bestId = filtered[0].id
      if (bestId) currentIdRef.current = bestId
      window.clearTimeout(timer)
      timer = window.setTimeout(savePos, 250)
    }
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        compute()
      })
    }
    const onVis = () => {
      if (document.visibilityState === 'hidden') savePos()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', savePos)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', savePos)
      document.removeEventListener('visibilitychange', onVis)
      if (raf) cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      savePos()
    }
  }, [filtered, savePos])

  // 回到页面时：等卡片渲染好后滚回上次看到的那一帧（图片容器固定正方形比例，不会因图片加载而跳动）
  useEffect(() => {
    if (restoredRef.current || !pendingPos || filtered.length === 0) return
    restoredRef.current = true
    const t = window.setTimeout(() => {
      const el = pendingPos.id ? cardRefs.current.get(pendingPos.id) : null
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 76
        window.scrollTo({ top: Math.max(0, top) })
        currentIdRef.current = pendingPos.id
        if (pendingPos.id !== filtered[0].id) toast('已回到上次看到的位置')
      } else if (pendingPos.y > 0) {
        window.scrollTo({ top: pendingPos.y })
        if (pendingPos.y > 120) toast('已回到上次看到的位置')
      }
    }, 100)
    return () => window.clearTimeout(t)
  }, [filtered, pendingPos])

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10 lg:max-w-6xl">
      <TopBar title="实物复习 · 看图认结构" />

      <Card className="mb-3">
        <p className="text-sm font-semibold text-ink">共 {all.length} 张标本图 · 直接看图对照，不用做题</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-2">
          来自老师《实物复习》83 页幻灯片（除封面和结束页），左边是标本/模型照片，右边是这张图要认出（或老师写的“各标号”）的结构。看图时自己先在心里指一遍，再对照文字看名称；部分图片还配有带标号的参考对照图（颅底内面观、颅底外面观、颅骨矢状面观），点图可放大对照。可搜索结构名快速找到对应页；看过的位置会自动记住，切出去查东西再回来还是原处。
        </p>
      </Card>

      <div className="mb-4 flex h-11 max-w-[520px] items-center gap-2 rounded-full bg-surface px-4 shadow-[var(--shadow-card)]">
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((q) => {
            const ch = getChapter(q.chapter)
            const sec = getSection(q.chapter, q.section)
            const frameNo = String(q.id).replace('q-ss-', '').padStart(2, '0')
            const ans = typeof q.answer === 'string' ? q.answer : ''
            return (
              <div key={q.id} ref={(el) => { if (el) cardRefs.current.set(q.id, el); else cardRefs.current.delete(q.id) }}>
                <Card>
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <Pill tone="lavender">第 {frameNo} 帧</Pill>
                    {q.imageHint && <Pill tone="sky">图：{q.imageHint}</Pill>}
                    <span className="text-xs text-ink-3">
                      {ch?.title}
                      {sec ? ` · ${sec.title}` : ''}
                    </span>
                  </div>
                  {q.image && (
                    <div className="relative mb-2.5 w-full overflow-hidden rounded-2xl border border-line bg-bg">
                      <div className="aspect-square w-full">
                        <img
                          src={`${import.meta.env.BASE_URL}${q.image.replace(/^\/+/, '')}`}
                          alt={`实物复习第 ${frameNo} 帧`}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      {q.imageHint && (
                        <span className="absolute top-2 left-2 rounded-full bg-surface/95 px-3 py-1 text-xs font-bold text-ink shadow-[var(--shadow-card)]">
                          {q.imageHint}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="rounded-2xl bg-bg px-3.5 py-3">
                    <p className="mb-1 text-xs font-bold text-primary">识别结构 / 对照答案</p>
                    <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">
                      <Highlight text={ans} query={query} />
                    </p>
                  </div>
                  {q.refImage && (() => {
                    const refSrc = `${import.meta.env.BASE_URL}${q.refImage.replace(/^\/+/, '')}`
                    const title = `参考图 · ${q.imageHint || '对照图'}`
                    return (
                      <div className="mt-2.5">
                        <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-ink-2">
                          <ZoomIn size={13} className="text-primary" /> {title}（带标号示意图，点图放大对照）
                        </p>
                        <button
                          type="button"
                          aria-label={`放大查看${title}`}
                          onClick={() => setZoom({ src: refSrc, alt: `${title}（带标号示意图）` })}
                          className="relative block w-full overflow-hidden rounded-2xl border border-line bg-white transition-transform active:scale-[0.99]"
                        >
                          <div className="aspect-[5/4] w-full">
                            <img src={refSrc} alt={`${title} 示意图`} loading="lazy" className="h-full w-full object-contain" />
                          </div>
                          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-[var(--shadow-card)]">
                            <ZoomIn size={12} /> 点图放大
                          </span>
                        </button>
                      </div>
                    )
                  })()}
                </Card>
              </div>
            )
          })}
        </div>
      )}

      {/* 参考图放大查看 */}
      {zoom && (
        <div
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/85 p-3"
          role="dialog"
          aria-label="查看参考大图"
          onClick={() => setZoom(null)}
        >
          <button
            type="button"
            aria-label="关闭大图"
            onClick={() => setZoom(null)}
            className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-white/95 text-ink shadow active:scale-95"
          >
            <X size={22} />
          </button>
          <img
            src={zoom.src}
            alt={zoom.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86vh] max-w-full rounded-xl bg-white object-contain"
          />
          <p className="mt-2 text-center text-xs text-white/85">{zoom.alt}</p>
        </div>
      )}
    </div>
  )
}
