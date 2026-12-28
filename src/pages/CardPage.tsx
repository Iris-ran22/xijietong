import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CalendarPlus, CircleCheck, Layers, Lightbulb, MapPin, Sparkles, SquarePen, Star } from 'lucide-react'
import { Button, EmptyState, Pill, TopBar, toast } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import { getCard, getChapter, getQuestionsByKnowledge, getSection, isDemoCard } from '../content'
import type { LocalMemory } from '../content/types'
import { useKnowledgeState } from '../features/knowledge/useKnowledgeState'
import { createQuizSession } from '../features/quiz/quizService'
import * as repo from '../db/repositories'
import { createSchedule } from '../lib/scheduler'
import { toDateKey } from '../lib/dates'

const LENSES = [
  { key: 'summary', label: '模块总结' },
  { key: 'holistic', label: '整体记忆' },
  { key: 'understanding', label: '理解性记忆' },
  { key: 'mnemonic', label: '口诀记忆' },
  { key: 'local', label: '局部记忆' },
] as const
type LensKey = (typeof LENSES)[number]['key']

const LOCAL_ROWS: (keyof LocalMemory)[] = ['位置', '形态', '毗邻', '血供神经', '临床联系', '标本辨认']
const MASTERY_LABEL = ['生疏', '熟悉', '掌握', '已牢记'] as const

// 知识点卡页：5 个记忆视角切换 + 收藏 / 需复习 / 已掌握
export default function CardPage() {
  const { cardId } = useParams()
  const [sp] = useSearchParams()
  const query = sp.get('q') ?? ''
  const navigate = useNavigate()
  const card = getCard(cardId ?? '')
  const { states, load, toggleFavorite, markMastered, markNeedReview } = useKnowledgeState()
  // 记忆上次看的视角；从 3D / 题目返回时还停在原来的视角
  const [lens, setLensState] = useState<LensKey>(() => {
    try {
      const v = sessionStorage.getItem('xjt:card-lens')
      if (v === 'summary' || v === 'holistic' || v === 'understanding' || v === 'mnemonic' || v === 'local') return v
    } catch {
      /* ignore */
    }
    return 'summary'
  })
  const setLens = (v: LensKey) => {
    setLensState(v)
    try {
      sessionStorage.setItem('xjt:card-lens', v)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    load()
  }, [load])

  // 记住每张知识卡看到的位置：去练相关题 / 看 3D 再返回时回到原处（持续记录滚动位置，离开时页面会先滚到顶）
  useEffect(() => {
    if (!cardId) return
    const key = `xjt:card-pos:${cardId}`
    let y = 0
    try {
      y = Number(sessionStorage.getItem(key) || 0)
    } catch {
      /* ignore */
    }
    if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y))
    const cardHash = `#/knowledge/card/${cardId}`
    const onScroll = () => {
      // 离开本卡时地址栏先变、页面再被滚回顶部；忽略这次滚到顶，保留离开前的位置
      const h = window.location.hash
      if (h !== cardHash && !h.startsWith(`${cardHash}?`)) return
      y = window.scrollY
    }
    const save = () => {
      try {
        if (y > 0) sessionStorage.setItem(key, String(y))
      } catch {
        /* ignore */
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', onVisibility)
      save()
    }
  }, [cardId])

  // 从「建议新学」点进来（?new=1）：自动把这张卡排进复习计划（明天第一次复习）
  const newHandled = useRef(false)
  useEffect(() => {
    if (!card || sp.get('new') !== '1' || newHandled.current) return
    newHandled.current = true
    void (async () => {
      const existed = await repo.getSchedule('card', card.id)
      if (existed) return
      const settings = await repo.getSettings()
      const now = Date.now()
      await repo.saveSchedule(createSchedule('card', card.id, toDateKey(now), settings.examDate, now))
      await repo.updateCardState(card.id, { learnedAt: now, lastAt: now })
      await load()
      toast('已加入复习计划，明天来复习这张卡')
    })()
  }, [card, sp, load])

  if (!card) return <Navigate to="/knowledge" replace />

  const state = states[card.id]
  const chapter = getChapter(card.chapter)
  const section = getSection(card.chapter, card.section)
  const favorite = state?.favorite ?? false
  const localRows = LOCAL_ROWS.filter((k) => card.local[k]?.trim())
  const linkedQuestions = getQuestionsByKnowledge(card.id)

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-36">
      <TopBar title="知识点" />

      <header className="mb-3">
        <h2 className="text-xl leading-snug font-bold text-ink"><Highlight text={card.title} query={query} /></h2>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Pill tone="neutral">
            {chapter?.title}
            {section ? ` · ${section.title}` : ''}
          </Pill>
          {isDemoCard(card) && <Pill tone="neutral">示例</Pill>}
          {card.oral && <Pill tone="pink">口腔重点</Pill>}
          {card.teacherStar && (
            <Pill tone="cream">
              <Star size={12} /> 老师强调
            </Pill>
          )}
          <Pill tone="mint">
            {'★'.repeat(card.examWeight)}
            {'☆'.repeat(3 - card.examWeight)} 重点
          </Pill>
          {state && <Pill tone="primary">{MASTERY_LABEL[state.mastery]}</Pill>}
        </div>
        {card.source.length > 0 && <p className="mt-2 text-xs text-ink-3">来源：{card.source.join(' · ')}</p>}
      </header>

      {query.trim() && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-cream/70 px-3 py-2 text-xs text-ink-2">
          <span>
            已标红搜索词「<span className="font-bold" style={{ color: '#D64545' }}>{query.trim()}</span>」（五个记忆模块都会标出）
          </span>
          <button type="button" onClick={() => navigate(`/knowledge/card/${card.id}`)} className="flex h-9 shrink-0 items-center rounded-full bg-surface px-3 font-semibold text-ink-2 active:scale-95">
            清除
          </button>
        </div>
      )}

      {/* 5 个记忆视角切换（横向可滑） */}
      <div
        role="tablist"
        aria-label="记忆视角"
        className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {LENSES.map((l) => (
          <button
            key={l.key}
            type="button"
            role="tab"
            aria-selected={lens === l.key}
            onClick={() => setLens(l.key)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
              lens === l.key ? 'bg-primary text-white shadow-[var(--shadow-card)]' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)]'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <section role="tabpanel" className="min-h-[50dvh]">
        {lens === 'summary' && (
          <div className="grid gap-3">
            <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex items-center gap-1.5">
                <Layers size={16} className="text-primary" />
                <h3 className="text-sm font-bold text-ink">模块总结</h3>
              </div>
              <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink"><Highlight text={card.summary} query={query} /></p>
            </div>
            {card.confusables?.map((c) => (
              <div key={c.对比项} className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
                <div className="mb-2 flex items-center gap-1.5">
                  <Sparkles size={16} className="text-error" />
                  <h3 className="text-sm font-bold text-ink">易混对比 · <Highlight text={c.对比项} query={query} /></h3>
                </div>
                <ul className="list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink">
                  {c.要点.map((p, i) => (
                    <li key={i}><Highlight text={p} query={query} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {lens === 'holistic' && (
          <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <div className="mb-2 flex items-center gap-1.5">
              <Layers size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-ink">整体记忆 · 先见森林，再见树木</h3>
            </div>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink"><Highlight text={card.holistic} query={query} /></p>
          </div>
        )}

        {lens === 'understanding' && (
          <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <div className="mb-2 flex items-center gap-1.5">
              <Lightbulb size={16} className="text-primary" />
              <h3 className="text-sm font-bold text-ink">理解性记忆 · 想明白就不怕忘</h3>
            </div>
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink"><Highlight text={card.understanding} query={query} /></p>
          </div>
        )}

        {lens === 'mnemonic' && (
          <div className="grid gap-3">
            <div className="rounded-[20px] bg-cream/70 p-4 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex items-center gap-1.5">
                <Lightbulb size={16} className="text-warning" />
                <h3 className="text-sm font-bold text-ink">口诀</h3>
              </div>
              <p className="text-lg leading-loose font-bold tracking-wide text-ink"><Highlight text={card.mnemonic.口诀} query={query} /></p>
            </div>
            <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
              <h3 className="mb-2 text-sm font-bold text-ink">逐句解释</h3>
              <ol className="grid gap-2.5">
                {card.mnemonic.逐句解释.map((line, i) => (
                  <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <span><Highlight text={line} query={query} /></span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}

        {lens === 'local' &&
          (localRows.length === 0 ? (
            <EmptyState emoji="📝" title="这张卡暂无局部记忆内容" description="正式内容会在 S5 整理后补充" />
          ) : (
            <div className="grid gap-3">
              {localRows.map((k) => (
                <div key={k} className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <MapPin size={15} className="text-primary" />
                    <h3 className="text-sm font-bold text-ink">{k}</h3>
                  </div>
                  <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink"><Highlight text={card.local[k] ?? ''} query={query} /></p>
                </div>
              ))}
            </div>
          ))}
      </section>

      {/* 刷题 ↔ 知识联动：去练这张卡相关的题 */}
      {linkedQuestions.length > 0 && (
        <div className="mt-4">
          <Button
            block
            variant="secondary"
            onClick={async () => {
              const s = await createQuizSession({
                mode: 'knowledge',
                title: `相关练习 · ${card.title}`,
                questions: linkedQuestions,
              })
              navigate(`/quiz/session/${s.id}`)
            }}
          >
            <SquarePen size={17} /> 练相关题（{linkedQuestions.length} 道）
          </Button>
        </div>
      )}

      {/* 底部操作栏：收藏 / 需复习 / 已掌握 */}
      <div
        className="fixed bottom-0 left-1/2 z-20 w-full max-w-[480px] lg:max-w-3xl -translate-x-1/2 border-t border-line bg-surface/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={favorite}
            onClick={async () => {
              const fav = await toggleFavorite(card.id)
              toast(fav ? '已收藏' : '已取消收藏')
            }}
            className={`flex h-12 shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold transition-transform active:scale-[0.97] ${
              favorite ? 'bg-cream/80 text-warning' : 'border border-line bg-bg text-ink-2'
            }`}
          >
            <Star size={18} style={favorite ? { fill: 'var(--color-warning)' } : undefined} />
            {favorite ? '已收藏' : '收藏'}
          </button>
          <Button
            variant="secondary"
            className="flex-1 px-2"
            onClick={async () => {
              await markNeedReview(card.id)
              toast('已加入复习计划，明天提醒你复习')
            }}
          >
            <CalendarPlus size={17} /> 加入复习计划
          </Button>
          <Button
            className="flex-1 px-2"
            onClick={async () => {
              await markMastered(card.id)
              toast('标记为已掌握，已加入复习计划', 'success')
            }}
          >
            <CircleCheck size={17} /> 已掌握
          </Button>
        </div>
      </div>
    </div>
  )
}
