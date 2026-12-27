import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Check, ListChecks, X as XIcon } from 'lucide-react'
import { BottomSheet, Button, Pill, TopBar } from '../components/ui'
import { getCard, getQuestion, isDemoQuestion } from '../content'
import type { BlankAnswer, Question, QuestionType } from '../content/types'
import * as repo from '../db/repositories'
import type { QuizSessionRecord, SelfRating } from '../db/schema'
import {
  getStoredAnswer,
  rateSubjective,
  revealSubjectiveAnswer,
  saveSessionIndex,
  submitObjective,
  summarizeSession,
  type SessionSummary,
  type StoredAnswer,
} from '../features/quiz/quizService'
import { describeAnswer } from '../lib/quizLogic'

const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  blank: '填空题',
  term: '名词解释',
  short: '简答题',
}

const RATING_LABEL: Record<SelfRating, string> = { remember: '记得', fuzzy: '模糊', forgot: '忘了' }

/** "A. 选项内容" → { letter: 'A', text: '选项内容' } */
function splitOption(opt: string): { letter: string; text: string } {
  const m = opt.match(/^\s*([A-Za-z])[.、．:：)）]\s*(.*)$/)
  if (m) return { letter: m[1].toUpperCase(), text: m[2] }
  const t = opt.trim()
  return { letter: t.slice(0, 1).toUpperCase(), text: t.slice(1).replace(/^[.、．:：)）]\s*/, '') }
}

/** 图片题资源路径（兼容部署在子路径下） */
function resolveAsset(path: string): string {
  if (/^(https?:|data:|\/|\.)/.test(path)) return path
  return `${import.meta.env.BASE_URL}${path}`
}

// 答题页：各题型作答 → 自动判分 → 即时解析；答题卡；退出自动保存、可续答
export default function QuizSessionPage() {
  const { sessionId } = useParams()
  const navigate = useNavigate()

  const [session, setSession] = useState<QuizSessionRecord | null | undefined>(undefined) // undefined 加载中
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [judge, setJudge] = useState<boolean | null>(null)
  const [text, setText] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [finished, setFinished] = useState(false)
  const [summary, setSummary] = useState<SessionSummary | null>(null)
  const qStartRef = useRef(Date.now())
  const busyRef = useRef(false)

  function initDraftFrom(s: QuizSessionRecord, i: number) {
    const qid = s.questionIds[i]
    const a = qid ? getStoredAnswer(s, qid) : {}
    setSelected(a.selected ?? [])
    setJudge(typeof a.judge === 'boolean' ? a.judge : null)
    setText(a.text ?? '')
    qStartRef.current = Date.now()
    busyRef.current = false
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const s = await repo.getQuizSession(sessionId ?? '')
      if (cancelled) return
      if (!s) {
        setSession(null)
        return
      }
      const startAt = Math.max(0, Math.min(s.index, s.questionIds.length - 1))
      setSession(s)
      setIndex(startAt)
      initDraftFrom(s, startAt)
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  async function goTo(i: number) {
    if (!session) return
    const clamped = Math.max(0, Math.min(session.questionIds.length - 1, i))
    const next = await saveSessionIndex(session, clamped)
    setSession(next)
    setIndex(clamped)
    initDraftFrom(next, clamped)
    setSheetOpen(false)
  }

  if (session === undefined) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-ink-3">加载中…</div>
    )
  }
  if (session === null) return <Navigate to="/quiz" replace />

  const total = session.questionIds.length

  if (finished && summary) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-4">
        <TopBar title="练习完成" onBack={() => navigate('/quiz')} />
        <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-16 text-center">
          <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-4xl">🎉</div>
          <h2 className="text-xl font-bold text-ink">本组练习完成！</h2>
          <div className="grid w-full grid-cols-3 gap-2">
            <Stat label="答对" value={summary.right} tone="text-primary" />
            <Stat label="答错" value={summary.wrong} tone="text-error" />
            <Stat label="未答" value={summary.unanswered} tone="text-ink-2" />
          </div>
          {summary.remember + summary.fuzzy + summary.forgot > 0 && (
            <p className="text-sm text-ink-2">
              主观自评：记得 {summary.remember} · 模糊 {summary.fuzzy} · 忘了 {summary.forgot}
            </p>
          )}
          <p className="text-xs text-ink-3">答错和自评"忘了"的题已进入错题本，并排入遗忘曲线复习计划</p>
          <Button block onClick={() => navigate('/quiz')}>
            返回刷题
          </Button>
        </div>
      </div>
    )
  }

  const q = getQuestion(session.questionIds[index])
  if (!q) return <Navigate to="/quiz" replace />

  const stored: StoredAnswer = getStoredAnswer(session, q.id)
  const subjective = q.type === 'term' || q.type === 'short'
  const submitted = !!stored.submitted
  const answered = submitted && (subjective ? !!stored.selfRating : true)
  const blankAns = q.type === 'blank' ? (q.answer as BlankAnswer) : null

  // ───────── 作答动作 ─────────

  async function handleSingle(letter: string) {
    if (!session || submitted || busyRef.current) return
    busyRef.current = true
    setSelected([letter])
    const { session: next } = await submitObjective(session, q!, { selected: [letter] }, Date.now() - qStartRef.current)
    setSession(next)
    busyRef.current = false
  }

  function toggleOption(letter: string) {
    if (submitted) return
    setSelected((prev) => (prev.includes(letter) ? prev.filter((x) => x !== letter) : [...prev, letter]))
  }

  async function handleMultipleConfirm() {
    if (!session || submitted || selected.length === 0 || busyRef.current) return
    busyRef.current = true
    const { session: next } = await submitObjective(session, q!, { selected }, Date.now() - qStartRef.current)
    setSession(next)
    busyRef.current = false
  }

  async function handleJudge(v: boolean) {
    if (!session || submitted || busyRef.current) return
    busyRef.current = true
    setJudge(v)
    const { session: next } = await submitObjective(session, q!, { judge: v }, Date.now() - qStartRef.current)
    setSession(next)
    busyRef.current = false
  }

  async function handleBlank() {
    if (!session || submitted || !text.trim() || busyRef.current) return
    busyRef.current = true
    const { session: next } = await submitObjective(session, q!, { text }, Date.now() - qStartRef.current)
    setSession(next)
    busyRef.current = false
  }

  async function handleReveal() {
    if (!session || submitted || busyRef.current) return
    busyRef.current = true
    const next = await revealSubjectiveAnswer(session, q!, { text })
    setSession(next)
    busyRef.current = false
  }

  async function handleRate(rating: SelfRating) {
    if (!session || stored.selfRating || busyRef.current) return
    busyRef.current = true
    const next = await rateSubjective(session, q!, rating, Date.now() - qStartRef.current)
    setSession(next)
    busyRef.current = false
  }

  async function handleNext() {
    if (!session) return
    if (index >= total - 1) {
      const s = summarizeSession(session)
      setSummary(s)
      setFinished(true)
      await repo.deleteQuizSession(session.id)
    } else {
      await goTo(index + 1)
    }
  }

  // ───────── 选项渲染辅助 ─────────
  const correctSet = new Set(Array.isArray(q.answer) ? (q.answer as string[]) : [])

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-4 pb-4">
      <TopBar
        title={session.title}
        onBack={() => navigate('/quiz')}
        right={
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex h-9 items-center gap-1 rounded-full bg-surface px-3 text-xs font-semibold text-ink shadow-[var(--shadow-card)]"
          >
            <ListChecks size={15} /> 答题卡
          </button>
        }
      />

      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm text-ink-2">
          第 <span className="font-bold text-ink">{index + 1}</span> / {total} 题
        </p>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
          {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
          {q.tags?.includes('口腔重点') && <Pill tone="pink">口腔重点</Pill>}
        </div>
      </div>

      {/* 题干 */}
      <div className="mb-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
        {q.image && (
          <img src={resolveAsset(q.image)} alt="题目图片" className="mb-3 w-full rounded-2xl object-contain" />
        )}
        <p className="text-[16px] leading-relaxed font-medium whitespace-pre-line text-ink">{q.stem}</p>
      </div>

      {/* 作答区 */}
      {(q.type === 'single' || q.type === 'multiple') && (
        <div className="grid gap-2.5">
          {q.options?.map((opt) => {
            const { letter, text: optText } = splitOption(opt)
            const isSel = selected.includes(letter)
            const isRight = correctSet.has(letter)
            let cls = 'border-line bg-surface text-ink'
            if (submitted) {
              if (isRight) cls = 'border-primary bg-primary-soft text-ink'
              else if (isSel) cls = 'border-error bg-error-soft text-ink'
              else cls = 'border-line bg-surface text-ink-3'
            } else if (isSel) {
              cls = 'border-primary bg-primary-soft text-ink'
            }
            const badge =
              submitted && isRight
                ? 'bg-primary text-white'
                : submitted && isSel
                  ? 'bg-error text-white'
                  : isSel
                    ? 'bg-primary text-white'
                    : 'bg-bg text-ink-2'
            return (
              <button
                key={letter}
                type="button"
                disabled={submitted}
                onClick={() => (q.type === 'single' ? handleSingle(letter) : toggleOption(letter))}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-[15px] leading-relaxed transition-colors active:scale-[0.99] ${cls}`}
              >
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${badge}`}>{letter}</span>
                <span className="min-w-0 flex-1">{optText}</span>
                {submitted && isRight && <Check size={18} className="shrink-0 text-primary" />}
                {submitted && isSel && !isRight && <XIcon size={18} className="shrink-0 text-error" />}
              </button>
            )
          })}
          {q.type === 'multiple' && !submitted && (
            <Button block disabled={selected.length === 0} onClick={handleMultipleConfirm}>
              确认答案{selected.length > 0 ? `（已选 ${selected.length} 项）` : ''}
            </Button>
          )}
        </div>
      )}

      {q.type === 'judge' && (
        <div className="grid grid-cols-2 gap-3">
          {[
            { v: true, label: '对' },
            { v: false, label: '错' },
          ].map(({ v, label }) => {
            const isSel = judge === v
            const isRight = (q.answer as boolean) === v
            let cls = 'border-line bg-surface text-ink'
            if (submitted) {
              if (isRight) cls = 'border-primary bg-primary-soft text-ink'
              else if (isSel) cls = 'border-error bg-error-soft text-ink'
              else cls = 'border-line bg-surface text-ink-3'
            } else if (isSel) {
              cls = 'border-primary bg-primary-soft text-ink'
            }
            return (
              <button
                key={label}
                type="button"
                disabled={submitted}
                onClick={() => handleJudge(v)}
                className={`flex h-14 items-center justify-center gap-2 rounded-2xl border-[1.5px] text-base font-bold transition-colors active:scale-[0.98] ${cls}`}
              >
                {submitted && isRight && <Check size={18} className="text-primary" />}
                {submitted && isSel && !isRight && <XIcon size={18} className="text-error" />}
                {label}
              </button>
            )
          })}
        </div>
      )}

      {q.type === 'blank' && (
        <div className="grid gap-2.5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={submitted}
            placeholder="在这里输入你的答案"
            aria-label="填空答案"
            className="h-12 w-full rounded-2xl border-[1.5px] border-line bg-surface px-4 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-primary disabled:opacity-70"
          />
          {!submitted && (
            <Button block disabled={!text.trim()} onClick={handleBlank}>
              对照答案
            </Button>
          )}
          {submitted && (
            <div className="rounded-2xl bg-surface p-3.5 text-sm shadow-[var(--shadow-card)]">
              <p className="text-ink-2">
                你的答案：<span className="text-ink">{text || '（空）'}</span>
              </p>
              <p className="mt-1 text-ink-2">
                标准答案：<span className="font-semibold text-ink">{blankAns?.标准答案}</span>
              </p>
              {stored.keywordHit && stored.keywordHit.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {stored.keywordHit.map((k) => (
                    <Pill key={k} tone="primary">
                      命中：{k}
                    </Pill>
                  ))}
                </div>
              )}
              {stored.keywordMiss && stored.keywordMiss.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {stored.keywordMiss.map((k) => (
                    <Pill key={k} tone="error">
                      漏掉：{k}
                    </Pill>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subjective && (
        <div className="grid gap-2.5">
          {!submitted ? (
            <>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={q.type === 'term' ? 3 : 4}
                placeholder="先自己默写/写要点（选填），再翻看答案对照"
                aria-label="自我默写"
                className="w-full resize-none rounded-2xl border-[1.5px] border-line bg-surface p-4 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-3 focus:border-primary"
              />
              <Button block onClick={handleReveal}>
                查看答案
              </Button>
            </>
          ) : (
            <>
              <div className="rounded-[20px] bg-primary-soft/70 p-4">
                {q.textbookQuote ? (
                  <p className="mb-1.5 text-xs font-semibold text-primary">
                    教材原文 · {q.textbookQuote.出处} · {q.textbookQuote.核对状态}
                  </p>
                ) : (
                  <p className="mb-1.5 text-xs font-semibold text-primary">参考答案</p>
                )}
                <p className="text-[15px] leading-loose whitespace-pre-line text-ink">{describeAnswer(q)}</p>
                {text.trim() && <p className="mt-3 border-t border-primary/20 pt-2 text-xs text-ink-2">你写的：{text}</p>}
              </div>
              {!stored.selfRating ? (
                <div>
                  <p className="mb-2 text-center text-sm text-ink-2">对照答案，你记得怎么样？</p>
                  <div className="grid grid-cols-3 gap-2">
                    <Button variant="secondary" onClick={() => handleRate('remember')}>
                      记得
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleRate('fuzzy')}
                      className="inline-flex h-12 items-center justify-center rounded-2xl bg-warning-soft px-5 text-[15px] font-semibold text-warning transition-transform active:scale-[0.97]"
                    >
                      模糊
                    </button>
                    <Button variant="danger" onClick={() => handleRate('forgot')}>
                      忘了
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-center text-sm text-ink-2">
                  已自评：<span className="font-semibold text-primary">{RATING_LABEL[stored.selfRating]}</span>
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* 解析区（客观题提交后 / 主观题翻开并自评后显示） */}
      {submitted && (!subjective || stored.selfRating) && <AnswerPanel q={q} stored={stored} />}

      {/* 底部导航 */}
      <div className="flex-1" />
      <div
        className="sticky bottom-0 z-10 -mx-4 mt-4 border-t border-line bg-bg/95 px-4 pt-3 backdrop-blur"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" disabled={index === 0} onClick={() => goTo(index - 1)}>
            上一题
          </Button>
          <Button className="flex-1" disabled={!answered} onClick={handleNext}>
            {index === total - 1 ? '完成练习' : '下一题'}
          </Button>
        </div>
      </div>

      {/* 答题卡 */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="答题卡">
        <div className="grid grid-cols-6 gap-2 pb-2">
          {session.questionIds.map((qid, i) => {
            const a = getStoredAnswer(session, qid)
            let cls = 'border border-line bg-bg text-ink-2'
            if (a.correct === true || a.selfRating === 'remember') cls = 'bg-primary text-white'
            else if (a.correct === false || a.selfRating === 'forgot') cls = 'bg-error text-white'
            else if (a.selfRating === 'fuzzy') cls = 'bg-warning text-white'
            if (i === index) cls += ' ring-2 ring-ink/40 ring-offset-1'
            return (
              <button
                key={qid}
                type="button"
                onClick={() => goTo(i)}
                className={`flex h-11 items-center justify-center rounded-xl text-sm font-semibold ${cls}`}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-3 rounded bg-primary" /> 对 / 记得
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-3 rounded bg-warning" /> 模糊
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-3 rounded bg-error" /> 错 / 忘了
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-3 rounded border border-line bg-bg" /> 未答
          </span>
        </div>
      </BottomSheet>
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

/** 解析区：判定横幅 + 解析各分块 + 来源 + 相关知识点入口 */
function AnswerPanel({ q, stored }: { q: Question; stored: StoredAnswer }) {
  const subjective = q.type === 'term' || q.type === 'short'
  const correct = stored.correct
  return (
    <div className="mt-3 grid gap-3">
      {!subjective && (
        <div
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${
            correct ? 'bg-primary-soft text-primary' : 'bg-error-soft text-error'
          }`}
        >
          {correct ? <Check size={18} /> : <XIcon size={18} />}
          {correct ? '答对啦！' : `答错了 · 正确答案：${describeAnswer(q)}`}
        </div>
      )}
      <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
        <p className="mb-2 text-sm font-bold text-ink">解析</p>
        <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{q.explanation.正确理由}</p>
        {q.explanation.错项辨析 && <SubBlock title="错项辨析" text={q.explanation.错项辨析} />}
        {q.explanation.记忆提示 && <SubBlock title="记忆提示" text={q.explanation.记忆提示} />}
        {q.explanation.临床联系 && <SubBlock title="临床联系" text={q.explanation.临床联系} />}
        <p className="mt-3 border-t border-line pt-2 text-xs text-ink-3">
          来源：{q.source}
          {isDemoQuestion(q) ? ' · 示例' : ''}
          {q.sourceFile ? ` · ${q.sourceFile}` : ''}
        </p>
      </div>
      {q.knowledgeIds && q.knowledgeIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {q.knowledgeIds.map((kid) => {
            const k = getCard(kid)
            if (!k) return null
            return (
              <Link
                key={kid}
                to={`/knowledge/card/${kid}`}
                className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary"
              >
                相关知识点：{k.title}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SubBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="mb-1 text-xs font-bold text-ink-2">{title}</p>
      <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{text}</p>
    </div>
  )
}
