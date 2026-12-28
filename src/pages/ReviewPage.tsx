import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, ChevronRight, ListChecks } from 'lucide-react'
import { Button, Card, EmptyState, Pill, TopBar, toast } from '../components/ui'
import { getCard, getChapter, getQuestion, getSection } from '../content'
import type { KnowledgeCard, Question } from '../content/types'
import type { LocalMemory } from '../content/types'
import * as repo from '../db/repositories'
import type { ScheduleRecord, SelfRating, SettingsRecord } from '../db/schema'
import { applyRating, planDaily } from '../lib/scheduler'
import { nextMastery, outcomeFromRating } from '../lib/quizLogic'
import { toDateKey } from '../lib/dates'
import { createQuizSession } from '../features/quiz/quizService'

interface DueCardItem {
  card: KnowledgeCard
  schedule: ScheduleRecord
}

const LOCAL_KEYS: (keyof LocalMemory)[] = ['位置', '形态', '毗邻', '血供神经', '临床联系', '标本辨认']

// 复习流程：到期知识卡逐张翻卡 → 记得/模糊/忘了 → 按遗忘曲线写回下次复习日期
export default function ReviewPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<SettingsRecord | null>(null)
  const [today, setToday] = useState('')
  const [queue, setQueue] = useState<DueCardItem[]>([])
  const [dueQuestions, setDueQuestions] = useState<Question[]>([])
  const [totalCards, setTotalCards] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [counts, setCounts] = useState({ remember: 0, fuzzy: 0, forgot: 0 })

  const load = useCallback(async () => {
    const t = toDateKey()
    const s = await repo.getSettings()
    const schedules = await repo.getAllSchedules()
    const dueAll = schedules.filter((x) => x.nextReviewAt <= t)
    const plan = planDaily(dueAll, s.dailyReviewLimit)
    const cards: DueCardItem[] = []
    const qs: Question[] = []
    for (const sc of plan.today) {
      if (sc.kind === 'card') {
        const c = getCard(sc.refId)
        if (c) cards.push({ card: c, schedule: sc })
      } else {
        const q = getQuestion(sc.refId)
        if (q) qs.push(q)
      }
    }
    setSettings(s)
    setToday(t)
    setQueue(cards)
    setTotalCards(cards.length)
    setDueQuestions(qs)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleRate(rating: SelfRating) {
    const cur = queue[0]
    if (!cur || busy || !settings) return
    setBusy(true)
    try {
      const now = Date.now()
      const rec = (await repo.getSchedule('card', cur.card.id)) ?? cur.schedule
      const next = applyRating(rec, rating, today, settings.examDate, { now })
      await repo.saveSchedule(next)

      const state = (await repo.getCardState(cur.card.id)) ?? repo.defaultCardState(cur.card.id)
      const mastery = nextMastery(state.mastery, outcomeFromRating(rating))
      await repo.updateCardState(cur.card.id, { mastery, learnedAt: state.learnedAt ?? now, lastAt: now })

      setCounts((c) => ({ ...c, [rating]: c[rating] + 1 }))
      setQueue((q) => q.slice(1))
      setRevealed(false)
      if (rating === 'forgot') toast('没关系，明天再记一次', 'default')
      else toast(`已记录 · 下次复习：${next.nextReviewAt}`, rating === 'remember' ? 'success' : 'default')
    } finally {
      setBusy(false)
    }
  }

  async function startQuestionReview() {
    if (dueQuestions.length === 0) return
    const s = await createQuizSession({ mode: 'review', title: '今日复习 · 到期错题', questions: dueQuestions })
    navigate(`/quiz/session/${s.id}`)
  }

  if (loading) {
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4">
        <TopBar title="复习" onBack={() => navigate('/today')} />
        <p className="py-10 text-center text-sm text-ink-3">加载中…</p>
      </div>
    )
  }

  const doneCount = counts.remember + counts.fuzzy + counts.forgot

  // ───────── 本轮完成 ─────────
  if (queue.length === 0) {
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
        <TopBar title="复习完成" onBack={() => navigate('/today')} />
        {doneCount === 0 ? (
          <EmptyState
            emoji="🌱"
            title="今天没有到期的知识卡"
            description="学完新知识卡或做题后，遗忘曲线会自动帮你排好复习日期"
            action={
              dueQuestions.length > 0 ? (
                <Button size="sm" onClick={startQuestionReview}>
                  <ListChecks size={15} /> 复习到期错题（{dueQuestions.length} 道）
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => navigate('/today')}>
                  返回今日
                </Button>
              )
            }
          />
        ) : (
          <div className="flex flex-col items-center gap-4 pt-6 text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-4xl">🎉</div>
            <h2 className="text-xl font-bold text-ink">本轮卡片复习完成！</h2>
            <div className="grid w-full grid-cols-3 gap-2">
              <Stat label="记得" value={counts.remember} tone="text-primary" />
              <Stat label="模糊" value={counts.fuzzy} tone="text-warning" />
              <Stat label="忘了" value={counts.forgot} tone="text-error" />
            </div>
            <p className="text-xs leading-relaxed text-ink-3">
              记得 → 间隔变长；模糊 → 间隔减半、近期再来；忘了 → 明天重记。下次复习日期已按遗忘曲线排好。
            </p>
            {dueQuestions.length > 0 ? (
              <Button block onClick={startQuestionReview}>
                <ListChecks size={17} /> 继续复习错题（{dueQuestions.length} 道）
              </Button>
            ) : null}
            <Button block variant={dueQuestions.length > 0 ? 'secondary' : 'primary'} onClick={() => navigate('/today')}>
              返回今日
            </Button>
          </div>
        )}
      </div>
    )
  }

  // ───────── 当前这张卡 ─────────
  const cur = queue[0]
  const card = cur.card
  const chapter = getChapter(card.chapter)
  const section = getSection(card.chapter, card.section)
  const localRows = LOCAL_KEYS.filter((k) => card.local[k]?.trim())
  const cueCount = localRows.length + (card.mnemonic.口诀 ? 1 : 0)

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
      <TopBar title="复习知识卡" onBack={() => navigate('/today')} />

      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-ink-2">
          第 <span className="font-bold text-ink">{doneCount + 1}</span> / {totalCards} 张
        </p>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Pill tone="lavender">第 {cur.schedule.stage + 1} 档复习</Pill>
          {cur.schedule.lapses > 0 && <Pill tone="error">忘过 {cur.schedule.lapses} 次</Pill>}
        </div>
      </div>

      <Card className="mb-3 !rounded-[24px] !p-5">
        <p className="text-xs text-ink-2">
          {chapter?.title}
          {section ? ` · ${section.title}` : ''}
        </p>
        <h2 className="mt-1 text-xl leading-snug font-bold text-ink">{card.title}</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {card.oral && <Pill tone="pink">口腔重点</Pill>}
          {card.teacherStar && <Pill tone="cream">★ 老师强调</Pill>}
          <Pill tone="mint">
            {'★'.repeat(card.examWeight)}
            {'☆'.repeat(3 - card.examWeight)} 重点
          </Pill>
        </div>

        {!revealed ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="mt-4 w-full rounded-2xl bg-bg px-4 py-5 text-center transition-transform active:scale-[0.99]"
          >
            <p className="text-sm font-semibold text-ink">先在心里回忆这张卡的要点</p>
            <p className="mt-1 text-xs text-ink-2">
              回忆提示：{cueCount > 0 ? `位置 / 形态 / 口诀（共 ${cueCount} 个提示）` : '整章框架与要点'}
            </p>
            <span className="mt-3 inline-flex h-10 items-center rounded-2xl bg-primary px-6 text-sm font-semibold text-white">
              显示要点
            </span>
          </button>
        ) : (
          <div className="mt-4 grid gap-3">
            <div>
              <p className="mb-1 text-xs font-bold text-ink-2">模块总结</p>
              <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{card.summary}</p>
            </div>
            {card.mnemonic.口诀 && (
              <div className="rounded-2xl bg-cream/70 p-3.5">
                <p className="mb-1 text-xs font-bold text-warning">口诀</p>
                <p className="text-base leading-loose font-bold tracking-wide text-ink">{card.mnemonic.口诀}</p>
                {card.mnemonic.逐句解释.length > 0 && (
                  <ol className="mt-2 grid gap-1">
                    {card.mnemonic.逐句解释.map((line, i) => (
                      <li key={i} className="text-[13px] leading-relaxed text-ink-2">
                        {i + 1}. {line}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
            {localRows.length > 0 && (
              <div className="grid gap-2">
                {localRows.map((k) => (
                  <div key={k} className="rounded-2xl bg-bg p-3">
                    <p className="text-xs font-bold text-primary">{k}</p>
                    <p className="mt-0.5 text-[14px] leading-relaxed whitespace-pre-line text-ink">{card.local[k]}</p>
                  </div>
                ))}
              </div>
            )}
            <Link to={`/knowledge/card/${card.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
              <BookOpen size={14} /> 看完整知识卡（5 个记忆视角） <ChevronRight size={14} />
            </Link>
          </div>
        )}
      </Card>

      {revealed ? (
        <div>
          <p className="mb-2 text-center text-sm text-ink-2">对照要点，你记得怎么样？</p>
          <div className="grid grid-cols-3 gap-2">
            <RatingButton label="记得" caption="间隔变长" tone="primary" disabled={busy} onClick={() => handleRate('remember')} />
            <RatingButton label="模糊" caption="间隔减半" tone="warning" disabled={busy} onClick={() => handleRate('fuzzy')} />
            <RatingButton label="忘了" caption="明天重记" tone="error" disabled={busy} onClick={() => handleRate('forgot')} />
          </div>
        </div>
      ) : (
        <p className="text-center text-xs text-ink-3">先回忆，再点「显示要点」对照；对照后选 记得 / 模糊 / 忘了</p>
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl bg-surface py-3 shadow-[var(--shadow-card)]">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-ink-2">{label}</p>
    </div>
  )
}

function RatingButton({
  label,
  caption,
  tone,
  disabled,
  onClick,
}: {
  label: string
  caption: string
  tone: 'primary' | 'warning' | 'error'
  disabled?: boolean
  onClick: () => void
}) {
  const cls =
    tone === 'primary'
      ? 'bg-primary text-white'
      : tone === 'warning'
        ? 'bg-warning-soft text-warning'
        : 'bg-error-soft text-error'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col items-center justify-center rounded-2xl px-2 py-2.5 transition-transform active:scale-[0.97] disabled:opacity-60 ${cls}`}
    >
      <span className="text-base font-bold">{label}</span>
      <span className="text-[11px] opacity-80">{caption}</span>
    </button>
  )
}
