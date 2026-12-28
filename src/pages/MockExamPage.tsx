import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play, Timer, Trash2 } from 'lucide-react'
import { Button, Card, TopBar, toast } from '../components/ui'
import { QUIZ_QUESTIONS } from '../content'
import { createQuizSession } from '../features/quiz/quizService'
import * as repo from '../db/repositories'
import type { QuizSessionRecord } from '../db/schema'

/** 模拟考规则（用户 2026-12-27 指定）：每套抽 25 题，整套限时 1 小时（60 分钟）；退出后再进接着原倒计时 */
export const MOCK_EXAM_SIZE = 25
export const MOCK_EXAM_SECONDS = 3600

function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function timeText(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (m === 0) return `${s} 秒`
  return s === 0 ? `${m} 分钟` : `${m} 分 ${s} 秒`
}

function answeredCountOf(s: QuizSessionRecord): number {
  return s.questionIds.filter((id) => {
    const a = s.answers?.[id] as { submitted?: boolean; selected?: string[]; judge?: boolean; text?: string } | undefined
    if (!a) return false
    return !!a.submitted || (Array.isArray(a.selected) && a.selected.length > 0) || typeof a.judge === 'boolean' || !!(a.text && a.text.trim())
  }).length
}

// 模拟考说明页：每套抽 25 题（不足取全部）打乱 + 限时 1 小时 + 到点自动交卷 + 交卷出分与章节薄弱分析
// 如果上次模拟考还没交卷：只能「继续」（按原开始时间接着倒计时），或先放弃再重新抽题
export default function MockExamPage() {
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [resume, setResume] = useState<QuizSessionRecord | null>(null)
  const [loadingResume, setLoadingResume] = useState(true)
  const [now, setNow] = useState(Date.now())
  const bankSize = QUIZ_QUESTIONS.length
  const count = Math.min(MOCK_EXAM_SIZE, bankSize)
  const totalSec = MOCK_EXAM_SECONDS

  useEffect(() => {
    let alive = true
    repo.getAllQuizSessions().then((all) => {
      if (!alive) return
      const mocks = all.filter((s) => s.mode === 'mock').sort((a, b) => b.updatedAt - a.updatedAt)
      setResume(mocks[0] ?? null)
      setLoadingResume(false)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!resume) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [resume])

  async function start() {
    if (count === 0 || starting) return
    setStarting(true)
    const s = await createQuizSession({
      mode: 'mock',
      title: '模拟考',
      questions: shuffle(QUIZ_QUESTIONS).slice(0, MOCK_EXAM_SIZE),
      timeLimitSec: totalSec,
    })
    navigate(`/quiz/session/${s.id}`)
  }

  async function abandonResume() {
    if (!resume) return
    await repo.deleteQuizSession(resume.id)
    setResume(null)
    toast('已放弃上次模拟考，可以重新开始')
  }

  if (loadingResume) {
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
        <TopBar title="模拟考" />
        <p className="py-10 text-center text-sm text-ink-3">正在检查有没有没做完的模拟考…</p>
      </div>
    )
  }

  if (resume) {
    const ans = answeredCountOf(resume)
    const limit = resume.timeLimitSec ?? totalSec
    const remainSec = Math.max(0, Math.ceil((resume.startedAt + limit * 1000 - now) / 1000))
    const expired = remainSec <= 0
    return (
      <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
        <TopBar title="模拟考" />
        <Card accent="pink" className="mb-4">
          <p className="text-lg font-bold text-ink">上次模拟考还没交卷</p>
          <p className="mt-1 text-sm text-ink-2">
            已答 {ans} / {resume.questionIds.length} 题 · 停在第 {Math.min(resume.index + 1, resume.questionIds.length)} 题
          </p>
          <p className="mt-2 text-sm font-semibold text-ink">
            剩余时间：
            <span className={expired ? 'text-error' : 'text-primary'}>
              {expired ? '已用完（继续进去将自动交卷）' : timeText(remainSec)}
            </span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-2">
            模拟考退出后不会重置计时：计时从你第一次点「开始模拟考」那一刻算起（共 {timeText(limit)}），中途退出再回来是接着原来的剩余时间继续。
          </p>
        </Card>

        <Button block size="lg" onClick={() => navigate(`/quiz/session/${resume.id}`)}>
          <Play size={18} /> {expired ? '查看并交卷' : '继续上次模拟考'}
        </Button>
        <button
          type="button"
          onClick={() => void abandonResume()}
          className="mx-auto mt-4 flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ink-3 active:bg-line/50"
        >
          <Trash2 size={14} /> 放弃这次模拟考，重新抽一套题
        </button>
        <p className="mt-2 text-center text-xs leading-relaxed text-ink-3">放弃后上次的作答不会计入成绩，也不影响错题本</p>
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-3xl px-4 pb-10">
      <TopBar title="模拟考" />

      <Card accent="pink" className="mb-4">
        <p className="text-lg font-bold text-ink">
          考前模拟 · {count} 题 · 限时 {timeText(totalSec)}
        </p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm leading-relaxed text-ink-2">
          <li>
            每套从题库随机抽 <span className="font-semibold text-ink">{MOCK_EXAM_SIZE} 题</span>打乱
            {bankSize < MOCK_EXAM_SIZE ? `（当前题库只有 ${bankSize} 题，先取全部）` : ''}
          </li>
          <li>
            整套限时 <span className="font-semibold text-ink">1 小时（60 分钟）</span>，顶部显示倒计时；
            <span className="font-semibold text-ink">时间到自动交卷</span>
          </li>
          <li>
            作答时不显示答案；交卷后统一出分，并逐题查看答案与解析；
            <span className="font-semibold text-ink">中途退出不会重置计时</span>，再进来接着原来的剩余时间继续
          </li>
          <li>交卷后出分：客观题得分 + 各章节表现（正确率低的排前面，方便查漏）</li>
          <li>答错和自评"忘了"的题自动进入错题本与复习计划（实物复习看图题不参与模拟考）</li>
        </ul>
      </Card>

      <Button block size="lg" disabled={count === 0 || starting} onClick={start}>
        <Timer size={18} /> {starting ? '正在准备…' : `开始模拟考（${count} 题 · ${timeText(totalSec)}）`}
      </Button>
      <p className="mt-3 text-center text-xs text-ink-3">开始后计时立即生效，退出再进也会接着剩余时间继续</p>
    </div>
  )
}
