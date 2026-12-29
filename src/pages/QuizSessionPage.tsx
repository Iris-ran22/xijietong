import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Check, ListChecks, Star, Timer, X as XIcon } from 'lucide-react'
import { BottomSheet, Button, Pill, TextbookQuote, TopBar, toast } from '../components/ui'
import { getCard, getChapter, getQuestion, isDemoQuestion } from '../content'
import type { BlankAnswer, Question, QuestionType } from '../content/types'
import { isObjectiveType } from '../content/types'
import * as repo from '../db/repositories'
import type { QuizSessionRecord, SelfRating } from '../db/schema'
import {
  finalizeQuiz,
  getStoredAnswer,
  rateSubjective,
  revealSubjectiveAnswer,
  submitObjective,
  recordSubjectiveRating,
  summarizeSession,
  type SessionSummary,
  type StoredAnswer,
} from '../features/quiz/quizService'
import { describeAnswer } from '../lib/quizLogic'
import Question3D from '../features/anatomy3d/Question3D'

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

/** 秒 → mm:ss */
function mmss(total: number): string {
  const s = Math.max(0, Math.floor(total))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** 这道题有没有作答（用于"已答"计数和答题卡颜色） */
function isAnsweredDraft(q: Question | undefined, a: StoredAnswer): boolean {
  if (a.submitted) return true
  if (!q) return false
  if (q.type === 'single' || q.type === 'multiple') return (a.selected?.length ?? 0) > 0
  if (q.type === 'judge') return typeof a.judge === 'boolean'
  return (a.text ?? '').trim().length > 0
}

/**
 * 答题页：做题时只作答、不显示对错和答案；全部做完点「交卷」后统一出分，
 * 并在结果页逐题查看答案、解析与自评（名解/简答）。退出自动保存草稿，可续答。
 */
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
  const [fav, setFav] = useState(false)
  const [, setTick] = useState(0)

  const sessionRef = useRef<QuizSessionRecord | null>(null)
  const busyRef = useRef(false)
  const autoSubmittedRef = useRef(false)
  /** 数据库写入串行队列：保证后发生的修改一定覆盖先发生的 */
  const writeChainRef = useRef<Promise<unknown>>(Promise.resolve())

  function enqueueWrite(fn: () => Promise<unknown>): Promise<unknown> {
    const p = writeChainRef.current.then(fn, fn)
    writeChainRef.current = p.catch(() => undefined)
    return p
  }

  function initDraftFrom(s: QuizSessionRecord, i: number) {
    const qid = s.questionIds[i]
    const a = qid ? getStoredAnswer(s, qid) : {}
    setSelected(a.selected ?? [])
    setJudge(typeof a.judge === 'boolean' ? a.judge : null)
    setText(a.text ?? '')
    setFav(false)
    if (qid) void repo.getQuestionState(qid).then((st) => setFav(!!st?.favorite))
    busyRef.current = false
  }

  /** 本地立即更新这道题的草稿，并排队写入数据库 */
  function applyDraft(qid: string, patch: StoredAnswer) {
    const s = sessionRef.current
    if (!s) return
    const next: QuizSessionRecord = {
      ...s,
      answers: { ...s.answers, [qid]: { selected: patch.selected, judge: patch.judge, text: patch.text } },
      updatedAt: Date.now(),
    }
    sessionRef.current = next
    setSession(next)
    void enqueueWrite(() => repo.saveQuizSession(next))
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
      sessionRef.current = s
      setSession(s)
      setIndex(startAt)
      initDraftFrom(s, startAt)
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  // 限时（模拟考）：每秒刷新一次倒计时
  useEffect(() => {
    if (!session?.timeLimitSec) return
    const t = setInterval(() => setTick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [session?.id, session?.timeLimitSec])

  const timeUp = !!(session?.timeLimitSec && Date.now() >= session.startedAt + session.timeLimitSec * 1000)

  // 到时间自动交卷
  useEffect(() => {
    if (!session || finished || !timeUp || autoSubmittedRef.current) return
    autoSubmittedRef.current = true
    toast('时间到，自动交卷')
    void handleFinalize()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp, finished])

  async function goTo(i: number) {
    const s = sessionRef.current
    if (!s) return
    const clamped = Math.max(0, Math.min(s.questionIds.length - 1, i))
    const next: QuizSessionRecord = { ...s, index: clamped, updatedAt: Date.now() }
    sessionRef.current = next
    setSession(next)
    setIndex(clamped)
    initDraftFrom(next, clamped)
    setSheetOpen(false)
    await enqueueWrite(() => repo.saveQuizSession(next))
  }

  /** 交卷：统一判分（客观题）、生成错题/排程/答题记录，进入结果页 */
  async function handleFinalize() {
    const s = sessionRef.current
    if (!s || busyRef.current || finished) return
    busyRef.current = true
    try {
      await writeChainRef.current // 等草稿全部落库
      const done = await finalizeQuiz(s)
      sessionRef.current = done
      setSession(done)
      setSummary(summarizeSession(done))
      setFinished(true)
      setSheetOpen(false)
      await repo.deleteQuizSession(done.id)
    } finally {
      busyRef.current = false
    }
  }

  if (session === undefined) {
    return <div className="flex min-h-dvh items-center justify-center text-sm text-ink-3">加载中…</div>
  }
  if (session === null) return <Navigate to="/quiz" replace />

  const total = session.questionIds.length
  /** 随机练习：答完一题就出这一题的答案、解析、课本原文和 3D，不用等交卷 */
  const instantMode = session.mode === 'random'

  // ───────────────────────── 结果页：交卷后统一看答案与解析 ─────────────────────────
  if (finished && summary) {
    const isMock = session.mode === 'mock'
    let objectiveTotal = 0
    let subjectiveTotal = 0
    const chapterStats = new Map<string, { total: number; right: number; wrong: number }>()
    if (isMock) {
      for (const qid of session.questionIds) {
        const qq = getQuestion(qid)
        if (!qq) continue
        const a = getStoredAnswer(session, qid)
        if (isObjectiveType(qq.type)) objectiveTotal += 1
        else subjectiveTotal += 1
        const ch = chapterStats.get(qq.chapter) ?? { total: 0, right: 0, wrong: 0 }
        ch.total += 1
        if (a.correct === true || a.selfRating === 'remember') ch.right += 1
        else if (a.correct === false || a.selfRating === 'forgot') ch.wrong += 1
        chapterStats.set(qq.chapter, ch)
      }
    }
    const scorePct = objectiveTotal > 0 ? Math.round((summary.right / objectiveTotal) * 100) : null
    const usedSec = Math.round((Date.now() - session.startedAt) / 1000)
    const chaptersRanked = [...chapterStats.entries()].sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total)

    async function rateOnResult(questionId: string, rating: SelfRating) {
      const qq = getQuestion(questionId)
      const cur = sessionRef.current
      if (!qq || !cur) return
      const a = getStoredAnswer(cur, questionId)
      await recordSubjectiveRating(qq, rating, cur.mode, a.text, 0)
      const next: QuizSessionRecord = {
        ...cur,
        answers: { ...cur.answers, [questionId]: { ...a, submitted: true, correct: null, selfRating: rating } },
      }
      sessionRef.current = next
      setSession(next)
    }

    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-28">
        <TopBar title={isMock ? '模拟考成绩' : '练习结果'} onBack={() => navigate('/quiz')} />

        {isMock ? (
          <div className="mb-4 flex flex-col items-center gap-3 rounded-[20px] bg-surface p-4 text-center shadow-[var(--shadow-card)]">
            <div className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-3xl">🏆</div>
            <div>
              <p className="text-5xl font-bold text-primary">
                {scorePct ?? '—'}
                <span className="text-xl">分</span>
              </p>
              <p className="mt-1 text-sm text-ink-2">
                客观题答对 {summary.right} / {objectiveTotal}
                {subjectiveTotal > 0
                  ? ` · 主观题 ${subjectiveTotal} 道（在下方逐题自评：记得 ${summary.remember} · 模糊 ${summary.fuzzy} · 忘了 ${summary.forgot}）`
                  : ''}
              </p>
              <p className="mt-1 text-xs text-ink-3">
                共 {total} 题 · 用时 {mmss(Math.min(usedSec, session.timeLimitSec ?? usedSec))}
                {session.timeLimitSec ? ` / 限时 ${mmss(session.timeLimitSec)}` : ''}
              </p>
            </div>
            <div className="w-full rounded-2xl bg-bg p-3.5 text-left">
              <p className="mb-2 text-sm font-bold text-ink">章节表现（正确率低的排前面，优先复习）</p>
              <div className="grid gap-3">
                {chaptersRanked.map(([cid, st]) => {
                  const ch = getChapter(cid)
                  const pct = st.total > 0 ? st.right / st.total : 0
                  const barColor = pct >= 0.6 ? 'bg-primary' : pct >= 0.3 ? 'bg-warning' : 'bg-error'
                  return (
                    <div key={cid}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-ink">{ch?.title ?? cid}</span>
                        <span className="text-ink-2">
                          对 {st.right} · 错 {st.wrong} · 共 {st.total}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden>
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.round(pct * 100)}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-4 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-2xl">🎉</span>
              <p className="text-lg font-bold text-ink">{instantMode ? '随机练习完成！下面可以逐题再看答案与解析' : '已交卷！答案与解析在下面逐题看'}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="答对" value={summary.right} tone="text-primary" />
              <Stat label="答错" value={summary.wrong} tone="text-error" />
              <Stat label="未答" value={summary.unanswered} tone="text-ink-2" />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-3">答错和自评"忘了"的题已进入错题本，并排入遗忘曲线复习计划；下划逐题查看答案、解析与自评。</p>
          </div>
        )}

        <h2 className="mb-2 text-sm font-bold text-ink-2">逐题答案与解析</h2>
        <div className="grid gap-4">
          {session.questionIds.map((qid, i) => (
            <ReviewCard
              key={qid}
              index={i}
              q={getQuestion(qid)}
              answer={getStoredAnswer(session, qid)}
              onRate={sessionRef.current ? (r) => void rateOnResult(qid, r) : undefined}
            />
          ))}
        </div>

        <div
          className="fixed bottom-0 left-1/2 z-20 w-full max-w-[480px] lg:max-w-3xl -translate-x-1/2 border-t border-line bg-bg/95 px-4 pt-3 backdrop-blur"
          style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
        >
          <Button block onClick={() => navigate('/quiz')}>
            返回刷题
          </Button>
        </div>
      </div>
    )
  }

  // ───────────────────────── 做题页 ─────────────────────────
  const q = getQuestion(session.questionIds[index])
  if (!q) return <Navigate to="/quiz" replace />

  const subjective = q.type === 'term' || q.type === 'short'
  const stored: StoredAnswer = getStoredAnswer(session, q.id)
  const answeredCount = session.questionIds.filter((id) => isAnsweredDraft(getQuestion(id), getStoredAnswer(session, id))).length
  const remainSec = session.timeLimitSec
    ? Math.max(0, Math.ceil((session.startedAt + session.timeLimitSec * 1000 - Date.now()) / 1000))
    : null
  /** 随机练习：本题已经交上去了 → 直接显示这一题的答案、解析、课本原文和 3D */
  const showInstantReview = instantMode && !!stored.submitted

  /** 随机练习：立即判分并保存（答错会自动进错题本与复习计划） */
  async function submitInstant(draft: StoredAnswer) {
    if (!sessionRef.current || !q || busyRef.current) return
    busyRef.current = true
    try {
      const { session: next } = await submitObjective(sessionRef.current, q, draft, 0)
      sessionRef.current = next
      setSession(next)
    } finally {
      busyRef.current = false
    }
  }

  function handleSingle(letter: string) {
    setSelected([letter])
    if (instantMode) {
      void submitInstant({ selected: [letter] })
      return
    }
    applyDraft(q!.id, { selected: [letter] })
  }

  function handleToggle(letter: string) {
    const next = selected.includes(letter) ? selected.filter((x) => x !== letter) : [...selected, letter]
    setSelected(next)
    applyDraft(q!.id, { selected: next })
  }

  function handleJudge(v: boolean) {
    setJudge(v)
    if (instantMode) {
      void submitInstant({ judge: v })
      return
    }
    applyDraft(q!.id, { judge: v })
  }

  function handleText(v: string) {
    setText(v)
    applyDraft(q!.id, { text: v })
  }

  /** 填空题：自己输入后提交判分（错了进错题本） */
  async function handleBlankSubmit() {
    if (!sessionRef.current || !text.trim() || busyRef.current) return
    busyRef.current = true
    try {
      const { session: next } = await submitObjective(sessionRef.current, q!, { text }, 0)
      sessionRef.current = next
      setSession(next)
    } finally {
      busyRef.current = false
    }
  }

  /** 填空题：自测「会 / 不会」——会：直接看答案（按答对记）；不会：看答案并加入错题本（按答错记，排入复习） */
  async function handleBlankSelf(know: boolean) {
    if (!sessionRef.current || busyRef.current) return
    busyRef.current = true
    try {
      const { session: next } = await submitObjective(sessionRef.current, q!, {}, 0, Date.now(), {
        forceCorrect: know,
        selfReport: know ? 'know' : 'unknown',
      })
      sessionRef.current = next
      setSession(next)
    } finally {
      busyRef.current = false
    }
  }

  /** 简答题：直接看答案（不做自评也能先看，看完可以马上自评） */
  async function revealShortAnswer() {
    if (!sessionRef.current || !q || busyRef.current) return
    busyRef.current = true
    try {
      const next = await revealSubjectiveAnswer(sessionRef.current, q, { text }, Date.now())
      sessionRef.current = next
      setSession(next)
    } finally {
      busyRef.current = false
    }
  }

  async function rateShortAnswer(rating: SelfRating) {
    if (!sessionRef.current || !q) return
    const next = await rateSubjective(sessionRef.current, q, rating, 0)
    sessionRef.current = next
    setSession(next)
  }

  async function submitMultipleInstant() {
    if (selected.length === 0) return
    await submitInstant({ selected })
  }

  async function toggleFav() {
    const next = !fav
    await repo.updateQuestionState(q!.id, { favorite: next })
    setFav(next)
    toast(next ? '已收藏这道题' : '已取消收藏')
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] lg:max-w-3xl flex-col px-4 pb-4">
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
        <p className="shrink-0 text-sm text-ink-2">
          第 <span className="font-bold text-ink">{index + 1}</span> / {total} 题
          <span className="ml-1.5 text-xs text-ink-3">已答 {answeredCount}</span>
        </p>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {remainSec !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                remainSec <= 60 ? 'bg-error-soft text-error' : 'bg-primary-soft text-primary'
              }`}
            >
              <Timer size={13} /> {mmss(remainSec)}
            </span>
          )}
          <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
          {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
          {q.tags?.includes('口腔重点') && <Pill tone="pink">口腔重点</Pill>}
          <button
            type="button"
            aria-label={fav ? '取消收藏这道题' : '收藏这道题'}
            aria-pressed={fav}
            onClick={toggleFav}
            className={`flex size-8 items-center justify-center rounded-full ${
              fav ? 'bg-cream/80 text-warning' : 'bg-surface text-ink-3 shadow-[var(--shadow-card)]'
            }`}
          >
            <Star size={16} style={fav ? { fill: 'var(--color-warning)' } : undefined} />
          </button>
        </div>
      </div>

      {/* 题干（随机练习已作答时直接显示下方解析卡，不重复题干） */}
      {!showInstantReview && (
        <div className="mb-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
          {q.image && <img src={resolveAsset(q.image)} alt="题目图片" className="mb-3 w-full rounded-2xl object-contain" />}
          <p className="text-[16px] leading-relaxed font-medium whitespace-pre-line text-ink">{q.stem}</p>
        </div>
      )}

      {showInstantReview ? (
        <ReviewCard
          index={index}
          q={q}
          answer={stored}
          onRate={subjective ? (r) => void rateShortAnswer(r) : undefined}
        />
      ) : (
        <>
      {/* 作答区（只记录选择，不判分、不显示答案） */}
      {(q.type === 'single' || q.type === 'multiple') && (
        <div className="grid gap-2.5">
          {q.options?.map((opt) => {
            const { letter, text: optText } = splitOption(opt)
            const isSel = selected.includes(letter)
            return (
              <button
                key={letter}
                type="button"
                aria-pressed={isSel}
                onClick={() => (q.type === 'single' ? handleSingle(letter) : handleToggle(letter))}
                className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-3 text-left text-[15px] leading-relaxed transition-colors active:scale-[0.99] ${
                  isSel ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink'
                }`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    isSel ? 'bg-primary text-white' : 'bg-bg text-ink-2'
                  }`}
                >
                  {letter}
                </span>
                <span className="min-w-0 flex-1">{optText}</span>
                {isSel && <Check size={18} className="shrink-0 text-primary" />}
              </button>
            )
          })}
          {q.type === 'multiple' && <p className="text-center text-xs text-ink-3">多选题：选好所有你认为正确的选项（可多选、可改）</p>}
          {q.type === 'multiple' && instantMode && (
            <Button className="h-12" disabled={selected.length === 0} onClick={() => void submitMultipleInstant()}>
              提交本题，看答案与解析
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
            return (
              <button
                key={label}
                type="button"
                aria-pressed={isSel}
                onClick={() => handleJudge(v)}
                className={`flex h-14 items-center justify-center gap-2 rounded-2xl border-[1.5px] text-base font-bold transition-colors active:scale-[0.98] ${
                  isSel ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink'
                }`}
              >
                {isSel && <Check size={18} className="text-primary" />}
                {label}
              </button>
            )
          })}
        </div>
      )}

      {q.type === 'blank' && !stored.submitted && (
        <div className="grid gap-2.5">
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => handleText(e.target.value)}
              placeholder="自己填写答案…"
              aria-label="填空答案"
              className="h-12 min-w-0 flex-1 rounded-2xl border-[1.5px] border-line bg-surface px-4 text-[15px] text-ink outline-none placeholder:text-ink-3 focus:border-primary"
            />
            <Button className="h-12 shrink-0 px-4" disabled={!text.trim()} onClick={handleBlankSubmit}>
              提交
            </Button>
          </div>
          <p className="text-center text-xs text-ink-3">— 或者先自测，直接看答案 —</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleBlankSelf(true)}
              className="flex flex-col items-center rounded-2xl bg-primary-soft px-3 py-2.5 text-primary transition-transform active:scale-[0.98]"
            >
              <span className="text-base font-bold">会</span>
              <span className="text-[11px]">直接看答案与解析</span>
            </button>
            <button
              type="button"
              onClick={() => handleBlankSelf(false)}
              className="flex flex-col items-center rounded-2xl bg-error-soft px-3 py-2.5 text-error transition-transform active:scale-[0.98]"
            >
              <span className="text-base font-bold">不会</span>
              <span className="text-[11px]">看答案，并加入错题本反复练</span>
            </button>
          </div>
        </div>
      )}

      {q.type === 'blank' && stored.submitted && <ReviewCard index={index} q={q} answer={stored} />}

      {subjective && !stored.submitted && (
        <div className="grid gap-2.5">
          <textarea
            value={text}
            onChange={(e) => handleText(e.target.value)}
            rows={q.type === 'term' ? 4 : 5}
            placeholder={q.type === 'short' ? '先自己默写/写要点（选填），写不出也可以点下面「直接看答案」' : '先自己默写/写要点（选填），交卷后对照答案自评'}
            aria-label="自我默写"
            className="w-full resize-none rounded-2xl border-[1.5px] border-line bg-surface p-4 text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink-3 focus:border-primary"
          />
          {(q.type === 'short' || instantMode) && (
            <button
              type="button"
              onClick={() => void revealShortAnswer()}
              className="flex h-12 items-center justify-center rounded-2xl bg-primary-soft text-[15px] font-semibold text-primary transition-transform active:scale-[0.98]"
            >
              直接看答案
            </button>
          )}
        </div>
      )}

      {subjective && stored.submitted && (
        <ReviewCard index={index} q={q} answer={stored} onRate={(r) => void rateShortAnswer(r)} />
      )}

      {q.type !== 'blank' && !(subjective && stored.submitted) && (
        <p className="mt-3 text-center text-xs leading-relaxed text-ink-3">
          {instantMode
            ? '随机练习：每答完一题马上显示答案、解析和课本原文（有 3D 会自动出现）；答错自动进错题本'
            : '做题时不显示答案和解析；全部做完后点「交卷」，再一起看答案与解析'}
        </p>
      )}
        </>
      )}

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
          {index === total - 1 ? (
            <Button className="flex-1" onClick={handleFinalize}>
              {instantMode ? `完成练习（已答 ${answeredCount}/${total}）` : `交卷（已答 ${answeredCount}/${total}）`}
            </Button>
          ) : (
            <Button className="flex-1" onClick={() => goTo(index + 1)}>
              下一题
            </Button>
          )}
        </div>
      </div>

      {/* 答题卡 */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="答题卡"
        footer={
          <Button block onClick={handleFinalize}>
            {instantMode ? `完成练习（已答 ${answeredCount}/${total}）` : `交卷（已答 ${answeredCount}/${total}）`}
          </Button>
        }
      >
        <div className="grid grid-cols-6 gap-2 pb-2">
          {session.questionIds.map((qid, i) => {
            const answered = isAnsweredDraft(getQuestion(qid), getStoredAnswer(session, qid))
            let cls = 'border border-line bg-bg text-ink-2'
            if (answered) cls = 'bg-primary text-white'
            else if (qid && getStoredAnswer(session, qid).submitted) cls = 'bg-primary text-white'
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
        <p className="mt-2 text-xs text-ink-2">
          {instantMode
            ? '绿色 = 已作答，白色 = 未作答；随机练习每答完一题就会显示这一题的答案与解析。'
            : '绿色 = 已作答，白色 = 未作答；做完后点下方「交卷」统一看答案与解析。'}
        </p>
      </BottomSheet>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl bg-bg py-2.5 text-center">
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-ink-2">{label}</p>
    </div>
  )
}

/** 结果页的单题回顾卡：作答对照 + 正确答案 + 解析 + 主观题自评入口 */
function ReviewCard({
  index,
  q,
  answer,
  onRate,
}: {
  index: number
  q: Question | undefined
  answer: StoredAnswer
  onRate?: (rating: SelfRating) => void
}) {
  if (!q) return null
  const subjective = q.type === 'term' || q.type === 'short'

  let statusLabel = '未答'
  let statusTone: 'primary' | 'error' | 'neutral' | 'warning' = 'neutral'
  if (!subjective) {
    if (answer.correct === true) {
      statusLabel = '答对'
      statusTone = 'primary'
    } else if (answer.correct === false) {
      statusLabel = '答错'
      statusTone = 'error'
    } else {
      statusLabel = '未答'
    }
  } else if (answer.selfRating) {
    statusLabel = RATING_LABEL[answer.selfRating]
    statusTone = answer.selfRating === 'remember' ? 'primary' : answer.selfRating === 'fuzzy' ? 'warning' : 'error'
  } else if (answer.submitted) {
    statusLabel = '待自评'
    statusTone = 'warning'
  } else {
    statusLabel = '未作答'
  }

  const correctSet = new Set(Array.isArray(q.answer) ? (q.answer as string[]) : [])
  const picked = answer.selected ?? []
  const blankAns = q.type === 'blank' ? (q.answer as BlankAnswer) : null

  return (
    <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-ink-3">第 {index + 1} 题</span>
        <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
        <Pill tone={statusTone}>{statusLabel}</Pill>
        {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
      </div>
      {q.image && <img src={resolveAsset(q.image)} alt="题目图片" className="mb-2 w-full rounded-2xl object-contain" />}
      <p className="text-[15px] leading-relaxed font-medium whitespace-pre-line text-ink">{q.stem}</p>

      {/* 单选 / 多选：选项对照 */}
      {(q.type === 'single' || q.type === 'multiple') && (
        <ul className="mt-2.5 grid gap-1.5">
          {q.options?.map((opt) => {
            const { letter, text: optText } = splitOption(opt)
            const isRight = correctSet.has(letter)
            const isPicked = picked.includes(letter)
            const cls = isRight ? 'bg-primary-soft text-ink' : isPicked ? 'bg-error-soft text-error' : 'text-ink-2'
            return (
              <li key={letter} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm leading-relaxed ${cls}`}>
                <span className="font-bold">{letter}</span>
                <span className="min-w-0 flex-1">{optText}</span>
                {isRight && <Check size={16} className="mt-0.5 shrink-0 text-primary" />}
                {isPicked && !isRight && <XIcon size={16} className="mt-0.5 shrink-0 text-error" />}
                {isPicked && isRight && <span className="shrink-0 text-xs font-semibold text-primary">你选的</span>}
              </li>
            )
          })}
        </ul>
      )}

      {/* 判断：作答对照 */}
      {q.type === 'judge' && (
        <p className="mt-2.5 rounded-xl bg-bg px-3 py-2 text-sm text-ink-2">
          你的答案：
          <span className={answer.judge === q.answer ? 'font-semibold text-primary' : 'font-semibold text-error'}>
            {typeof answer.judge === 'boolean' ? (answer.judge ? '对' : '错') : '未答'}
          </span>
          <span className="mx-2 text-ink-3">｜</span>
          正确答案：<span className="font-semibold text-primary">{q.answer ? '对' : '错'}</span>
        </p>
      )}

      {/* 填空：作答对照 + 关键词 */}
      {q.type === 'blank' && (
        <div className="mt-2.5 rounded-xl bg-bg px-3 py-2 text-sm text-ink-2">
          <p>
            你的答案：
            <span className={answer.correct ? 'font-semibold text-primary' : 'font-semibold text-error'}>
              {answer.selfReport === 'know' ? '自测：会' : answer.selfReport === 'unknown' ? '自测：不会' : answer.text?.trim() ? answer.text : '未答'}
            </span>
          </p>
          <p className="mt-0.5">
            标准答案：<span className="font-semibold text-ink">{blankAns?.标准答案}</span>
          </p>
          {((answer.keywordHit?.length ?? 0) > 0 || (answer.keywordMiss?.length ?? 0) > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {answer.keywordHit?.map((k) => (
                <Pill key={k} tone="primary">
                  命中：{k}
                </Pill>
              ))}
              {answer.keywordMiss?.map((k) => (
                <Pill key={k} tone="error">
                  漏掉：{k}
                </Pill>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 名解 / 简答：参考答案 + 自评 */}
      {subjective && (
        <>
          <div className="mt-2.5 rounded-2xl bg-primary-soft/70 p-3.5">
            <p className="mb-1 text-xs font-semibold text-primary">参考答案</p>
            <p className="text-[15px] leading-loose whitespace-pre-line text-ink">{describeAnswer(q)}</p>
            {answer.text?.trim() && <p className="mt-2 border-t border-primary/20 pt-2 text-xs text-ink-2">你写的：{answer.text}</p>}
          </div>
          {answer.submitted && onRate && (
            answer.selfRating ? (
              <p className="mt-2 text-center text-sm text-ink-2">
                已自评：<span className="font-semibold text-primary">{RATING_LABEL[answer.selfRating]}</span>
              </p>
            ) : (
              <div className="mt-2.5">
                <p className="mb-1.5 text-center text-sm text-ink-2">对照答案，你记得怎么样？</p>
                <div className="grid grid-cols-3 gap-2">
                  <Button size="sm" variant="secondary" onClick={() => onRate('remember')}>
                    记得
                  </Button>
                  <button
                    type="button"
                    onClick={() => onRate('fuzzy')}
                    className="inline-flex h-9 items-center justify-center rounded-2xl bg-warning-soft px-3 text-sm font-semibold text-warning transition-transform active:scale-[0.97]"
                  >
                    模糊
                  </button>
                  <Button size="sm" variant="danger" onClick={() => onRate('forgot')}>
                    忘了
                  </Button>
                </div>
              </div>
            )
          )}
        </>
      )}

      {/* 解析 */}
      <div className="mt-3 border-t border-line pt-3">
        <p className="mb-1.5 text-xs font-bold text-ink-2">解析</p>
        <TextbookQuote q={q} className="mb-3" />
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
        {/* 解析里的 3D 结构：自动识别题目涉及的结构，可展开看 3D */}
        <Question3D q={q} />

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-3">
            来源：{q.source}
            {isDemoQuestion(q) ? ' · 示例' : ''}
            {q.sourceFile ? ` · ${q.sourceFile}` : ''}
          </span>
          {q.knowledgeIds?.map((kid) => {
            const k = getCard(kid)
            if (!k) return null
            return (
              <Link
                key={kid}
                to={`/knowledge/card/${kid}`}
                className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary"
              >
                相关知识点：{k.title}
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
