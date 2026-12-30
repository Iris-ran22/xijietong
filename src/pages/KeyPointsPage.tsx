import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookMarked, ChevronDown, Play, Sparkles } from 'lucide-react'
import { Button, Card, Pill, TextbookQuote, TopBar, toast } from '../components/ui'
import { getQuestion } from '../content'
import { KEYPOINT_ITEM_COUNT, KEYPOINT_SECTIONS, type KeyPointItem } from '../content/keyPoints'
import type { Question } from '../content/types'
import { describeAnswer } from '../lib/quizLogic'
import { createQuizSession } from '../features/quiz/quizService'
import { TYPE_LABEL } from '../features/quiz/labels'

const TYPE_TONE = (t: string) => {
  if (t.includes('名词解释')) return 'lavender' as const
  if (t.includes('简答')) return 'primary' as const
  if (t.includes('客观')) return 'sky' as const
  return 'neutral' as const
}

function splitOption(opt: string): { letter: string; text: string } {
  const m = opt.match(/^\s*([A-Za-z])[.、．:：)）]\s*(.*)$/)
  if (m) return { letter: m[1].toUpperCase(), text: m[2] }
  const t = opt.trim()
  return { letter: t.slice(0, 1).toUpperCase(), text: t.slice(1).replace(/^[.、．:：)）]\s*/, '') }
}

/** 解析某个要点的答案：能手写答案就用手写，否则引用原题库名词解释/简答题答案 */
function answerBlocks(item: KeyPointItem): { label?: string; text: string }[] {
  const blocks: { label?: string; text: string }[] = []
  if (item.answer) blocks.push({ text: item.answer })
  for (const s of item.sources ?? []) {
    const q = getQuestion(s.id)
    if (!q) continue
    blocks.push({ label: s.label, text: describeAnswer(q) })
  }
  return blocks
}

/** 原题库里的客观题（只取客观题；万一配到了名词/简答也能兜底显示） */
function linkedQuestions(item: KeyPointItem): Question[] {
  return (item.questionIds ?? []).map((id) => getQuestion(id)).filter((q): q is Question => !!q)
}

function MiniQuestion({ q, index }: { q: Question; index: number }) {
  const ans = describeAnswer(q)
  return (
    <details className="group rounded-2xl border border-line bg-bg/70 px-3.5 py-3 open:bg-surface">
      <summary className="flex cursor-pointer list-none items-start gap-2 text-left">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 flex flex-wrap items-center gap-1.5">
            <Pill tone="sky">{TYPE_LABEL[q.type]}</Pill>
            <span className="text-xs text-ink-3">点开看答案与解析</span>
          </span>
          <span className="block text-sm leading-relaxed font-medium whitespace-pre-line text-ink">{q.stem}</span>
          <span className="mt-1 block text-xs font-semibold text-primary">答案：{ans}</span>
        </span>
        <ChevronDown size={16} className="mt-1 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 grid gap-2 border-t border-line pt-3">
        {q.options && (
          <ul className="grid gap-1 text-sm text-ink-2">
            {q.options.map((o) => {
              const { letter, text } = splitOption(o)
              return (
                <li key={o} className="flex gap-1.5">
                  <span className="font-bold">{letter}</span>
                  <span>{text}</span>
                </li>
              )
            })}
          </ul>
        )}
        <div className="rounded-xl bg-primary-soft/60 p-3 text-sm leading-relaxed whitespace-pre-line text-ink">
          <span className="font-semibold text-primary">答案：</span>
          {ans}
        </div>
        <div className="text-sm leading-relaxed text-ink-2">
          <p className="mb-1 text-xs font-bold text-ink-2">解析</p>
          <p className="text-ink">{q.explanation.正确理由}</p>
          {q.explanation.错项辨析 && <p className="mt-1">错项辨析：{q.explanation.错项辨析}</p>}
          {q.explanation.记忆提示 && <p className="mt-1">记忆提示：{q.explanation.记忆提示}</p>}
        </div>
        <TextbookQuote q={q} />
      </div>
    </details>
  )
}

export default function KeyPointsPage() {
  const navigate = useNavigate()
  const [sectionId, setSectionId] = useState<string>('all')
  const sections = sectionId === 'all' ? KEYPOINT_SECTIONS : KEYPOINT_SECTIONS.filter((s) => s.id === sectionId)

  async function practice(item: KeyPointItem) {
    const qs = linkedQuestions(item)
    if (qs.length === 0) {
      toast('这道题还没有配到客观题')
      return
    }
    const s = await createQuizSession({
      mode: 'random',
      title: `重点题库 · ${item.title}`,
      questions: qs,
    })
    navigate(`/quiz/session/${s.id}`)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10 lg:max-w-5xl">
      <TopBar title="重点题库" />
      <Card accent="coral" className="mb-3 !bg-coral/20">
        <div className="flex items-start gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-coral/60 text-ink">
            <BookMarked size={19} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-ink">老师考前串讲 · 重点题库</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">
              依据老师发的重点清单 + 考前串讲录音整理，按老师讲的顺序排；每个考点标了老师说的题型（名词解释 / 简答 / 客观题），点名为客观题的已从原题库配好题，可点「一起练」；《梳理》里没写但老师口头强调的已用【补充】标出。
            </p>
            <p className="mt-1 text-[11px] text-ink-3">共 {KEYPOINT_SECTIONS.length} 个模块 · {KEYPOINT_ITEM_COUNT} 个考点</p>
          </div>
        </div>
      </Card>

      {/* 模块筛选 */}
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[{ id: 'all', title: `全部（${KEYPOINT_ITEM_COUNT}）` }, ...KEYPOINT_SECTIONS.map((s) => ({ id: s.id, title: s.title }))].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSectionId(s.id)}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
              sectionId === s.id ? 'bg-primary text-white shadow-[var(--shadow-card)]' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)]'
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="grid gap-6">
        {sections.map((sec) => (
          <section key={sec.id}>
            <h2 className="text-lg font-bold text-ink">{sec.title}</h2>
            {sec.note && <p className="mt-1 text-xs leading-relaxed text-ink-2">{sec.note}</p>}
            <div className="mt-3 grid gap-3">
              {sec.items.map((item, idx) => {
                const blocks = answerBlocks(item)
                const qs = linkedQuestions(item)
                return (
                  <Card key={item.id} accent={item.optional ? 'cream' : 'mint'}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                        {idx + 1}
                      </span>
                      <h3 className="min-w-0 flex-1 text-[16px] leading-snug font-bold text-ink">{item.title}</h3>
                      {item.optional && <Pill tone="neutral">了解</Pill>}
                      {item.types.map((t) => (
                        <Pill key={t} tone={TYPE_TONE(t)}>
                          {t}
                        </Pill>
                      ))}
                    </div>

                    {item.teacherNote && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-cream/50 px-3 py-2 text-xs leading-relaxed text-ink-2">
                        <Sparkles size={14} className="mt-0.5 shrink-0 text-warning" />
                        <span>{item.teacherNote}</span>
                      </p>
                    )}

                    {blocks.length > 0 && (
                      <div className="mt-2.5 grid gap-2">
                        {blocks.map((b, i) => (
                          <div key={i} className="rounded-2xl bg-primary-soft/50 p-3.5">
                            {b.label && <p className="mb-1 text-xs font-bold text-primary">{b.label}</p>}
                            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{b.text}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.extra && (
                      <div className="mt-2 rounded-2xl border border-warning/30 bg-cream/40 p-3">
                        <p className="mb-1 text-xs font-bold text-warning">老师强调 / 补充答案</p>
                        <p className="text-sm leading-relaxed whitespace-pre-line text-ink">{item.extra}</p>
                      </div>
                    )}

                    {qs.length > 0 && (
                      <div className="mt-3 border-t border-line pt-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-ink">题库里对应的客观题（{qs.length} 道）</p>
                          <Button size="sm" className="shrink-0" onClick={() => void practice(item)}>
                            <Play size={14} /> 一起练
                          </Button>
                        </div>
                        <div className="grid gap-2">
                          {qs.map((q, i) => (
                            <MiniQuestion key={q.id} q={q} index={i} />
                          ))}
                        </div>
                      </div>
                    )}
                    {qs.length === 0 && item.types.some((t) => t.includes('客观')) && (
                      <p className="mt-3 border-t border-line pt-2.5 text-xs leading-relaxed text-ink-3">
                        原题库里暂无直接对应的客观题，先按上面答案记熟即可。
                      </p>
                    )}
                  </Card>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
