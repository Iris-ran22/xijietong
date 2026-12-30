import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookMarked, Brain, CalendarHeart, ChevronRight, ClipboardList, FlaskConical, Images, ListChecks, Play, Shuffle, Star, Timer, Trash2 } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import { BottomSheet, Button, Card, Pill, toast } from '../components/ui'
import { CHAPTERS, QUIZ_QUESTIONS, getShishiQuestions, isDemoQuestion } from '../content'
import type { Question } from '../content/types'
import * as repo from '../db/repositories'
import type { QuizSessionRecord } from '../db/schema'
import { createQuizSession, getLatestUnfinishedSession, getStoredAnswer } from '../features/quiz/quizService'
import { openOrCreateDailySession } from '../features/quiz/dailyPractice'

type ModeKey = 'chapter' | 'random' | 'daily' | 'wrong' | 'favorite' | 'mock' | 'study' | 'experiment' | 'keypoints'

const MODES: { key: ModeKey; Icon: typeof ListChecks; title: string; desc: string; tone: string }[] = [
  { key: 'chapter', Icon: ListChecks, title: '章节练习', desc: '按章选范围', tone: 'bg-mint/70' },
  { key: 'random', Icon: Shuffle, title: '随机练习', desc: '打乱顺序·逐题看解析', tone: 'bg-sky/70' },
  { key: 'daily', Icon: CalendarHeart, title: '每日一练', desc: '到期错题+新题 20 道', tone: 'bg-lavender/60' },
  { key: 'wrong', Icon: ClipboardList, title: '错题本', desc: '做错的题', tone: 'bg-coral/70' },
  { key: 'favorite', Icon: Star, title: '收藏夹', desc: '收藏的题', tone: 'bg-cream/80' },
  { key: 'mock', Icon: Timer, title: '模拟考', desc: '计时出分', tone: 'bg-pink/70' },
  { key: 'study', Icon: Brain, title: '背题模式', desc: '先看解析', tone: 'bg-mint/70' },
  { key: 'experiment', Icon: FlaskConical, title: '实验要点', desc: '实验任务单 9 个实验', tone: 'bg-cream/80' },
  { key: 'keypoints', Icon: BookMarked, title: '重点题库', desc: '老师考前串讲重点', tone: 'bg-coral/60' },
]

/** 洗牌（Fisher–Yates） */
function shuffle<T>(list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 刷题首页：继续上次练习 + 练习模式入口
export default function QuizPage() {
  const navigate = useNavigate()
  const [resume, setResume] = useState<QuizSessionRecord | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const loadResume = useCallback(async () => {
    setResume(await getLatestUnfinishedSession())
  }, [])

  useEffect(() => {
    loadResume()
  }, [loadResume])

  async function startSession(mode: string, title: string, questions: Question[], timeLimitSec?: number) {
    if (questions.length === 0) {
      toast('这个范围还没有题目，换个范围试试')
      return
    }
    const s = await createQuizSession({ mode, title, questions, timeLimitSec })
    navigate(`/quiz/session/${s.id}`)
  }

  async function onMode(key: ModeKey) {
    if (key === 'chapter') {
      setSheetOpen(true)
      return
    }
    if (key === 'daily') {
      const res = await openOrCreateDailySession()
      if (!res) {
        toast('题库暂时没有题目')
        return
      }
      toast(
        res.plan.dueCount > 0
          ? `每日一练：到期错题 ${res.plan.dueCount} 道 + 新题/薄弱题 ${res.plan.newCount} 道`
          : `每日一练：${res.plan.total} 道（新题/薄弱题为主）`,
      )
      navigate(`/quiz/session/${res.session.id}`)
      return
    }
    if (key === 'random') {
      startSession('random', '随机练习', shuffle(QUIZ_QUESTIONS))
      return
    }
    const routes: Partial<Record<ModeKey, string>> = {
      wrong: '/quiz/wrong',
      favorite: '/quiz/favorites',
      mock: '/quiz/mock',
      study: '/quiz/study',
      experiment: '/quiz/experiment',
      keypoints: '/keypoints',
    }
    const to = routes[key]
    if (to) navigate(to)
  }

  const onlyDemo = QUIZ_QUESTIONS.every(isDemoQuestion)
  const shishiCount = getShishiQuestions().length
  const resumeAnswered = resume ? resume.questionIds.filter((id) => getStoredAnswer(resume, id).submitted).length : 0

  return (
    <div className="mx-auto w-full lg:max-w-5xl">
      <PageHeader title="刷题" subtitle="刷题 · 交卷看解析 · 错题本" />

      <Link to="/shishi" className="mb-4 block">
        <Card accent="coral">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-coral/60 text-ink">
                <Images size={20} />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-semibold text-ink">
                  实物复习 · 看图认结构 <Pill tone="coral">{shishiCount} 张</Pill>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-2">老师实物复习幻灯片：直接看标本图 + 结构名单，不用做题、不用填空</p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ink-3" />
          </div>
        </Card>
      </Link>

      {resume && (
        <Card accent="mint" className="mb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs text-primary">继续上次练习</p>
              <p className="mt-0.5 truncate font-semibold text-ink">{resume.title}</p>
              <p className="mt-0.5 text-xs text-ink-2">
                已答 {resumeAnswered} / {resume.questionIds.length} 题 · 停在第 {resume.index + 1} 题
                {resume.timeLimitSec ? ` · ${Math.max(0, Math.ceil((resume.startedAt + resume.timeLimitSec * 1000 - Date.now()) / 1000)) > 0 ? '限时还在计时，继续接着原来剩余时间' : '限时已到，继续后将自动交卷'}` : ''}
              </p>
            </div>
            <Button
              size="sm"
              className="shrink-0"
              onClick={() => navigate(`/quiz/session/${resume.id}`)}
            >
              <Play size={15} /> 继续
            </Button>
          </div>
          <button
            type="button"
            onClick={async () => {
              await repo.deleteQuizSession(resume.id)
              setResume(null)
              toast('已放弃上次练习')
            }}
            className="mt-2.5 inline-flex items-center gap-1 text-xs text-ink-3 active:opacity-70"
          >
            <Trash2 size={13} /> 放弃这次练习
          </button>
        </Card>
      )}

      {onlyDemo && (
        <p className="mb-4 rounded-2xl bg-cream/60 px-3 py-2 text-xs leading-relaxed text-ink-2">
          当前只有 5 道占位"示例题"，用来测试刷题流程；正式题目上线后会自动替换。
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {MODES.map(({ key, Icon, title, desc, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => onMode(key)}
            className="flex items-center gap-3 rounded-[20px] bg-surface p-4 text-left shadow-[var(--shadow-card)] transition-transform active:scale-[0.97]"
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${tone} text-ink`}>
              <Icon size={20} strokeWidth={1.9} />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-ink">{title}</span>
              <span className="block text-xs text-ink-3">{desc}</span>
            </span>
          </button>
        ))}
      </div>

      {/* 章节选择弹层 */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="选择章节">
        <ul className="grid gap-2 pb-2">
          {CHAPTERS.filter((ch) => ch.id !== 'ch8').map((ch) => {
            const qs = QUIZ_QUESTIONS.filter((q) => q.chapter === ch.id)
            return (
              <li key={ch.id}>
                <button
                  type="button"
                  disabled={qs.length === 0}
                  onClick={() => {
                    setSheetOpen(false)
                    startSession('chapter', `${ch.title} · 章节练习`, qs)
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl bg-bg px-4 py-3 text-left transition-colors active:bg-line/60 disabled:opacity-45"
                >
                  <span className="font-medium text-ink">{ch.title}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {qs.length > 0 ? <Pill tone="primary">{qs.length} 题</Pill> : <span className="text-xs text-ink-3">暂无题目</span>}
                    <ChevronRight size={16} className="text-ink-3" />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </BottomSheet>
    </div>
  )
}
