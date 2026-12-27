import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Timer } from 'lucide-react'
import { Button, Card, TopBar } from '../components/ui'
import { ALL_QUESTIONS } from '../content'
import { createQuizSession } from '../features/quiz/quizService'

/** 模拟考规则（用户 2026-12-27 指定）：每套抽 25 题，每题 20 秒 */
export const MOCK_EXAM_SIZE = 25
export const MOCK_SECONDS_PER_QUESTION = 20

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

// 模拟考说明页：每套抽 25 题（不足取全部）打乱 + 每题 20 秒 + 到点自动交卷 + 交卷出分与章节薄弱分析
export default function MockExamPage() {
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const bankSize = ALL_QUESTIONS.length
  const count = Math.min(MOCK_EXAM_SIZE, bankSize)
  const totalSec = count * MOCK_SECONDS_PER_QUESTION

  async function start() {
    if (count === 0 || starting) return
    setStarting(true)
    const s = await createQuizSession({
      mode: 'mock',
      title: '模拟考',
      questions: shuffle(ALL_QUESTIONS).slice(0, MOCK_EXAM_SIZE),
      timeLimitSec: totalSec,
    })
    navigate(`/quiz/session/${s.id}`)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-4 pb-10">
      <TopBar title="模拟考" />

      <Card accent="pink" className="mb-4">
        <p className="text-lg font-bold text-ink">
          考前模拟 · {count} 题 · 限时 {timeText(totalSec)}
        </p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm leading-relaxed text-ink-2">
          <li>
            每套从题库随机抽 <span className="font-semibold text-ink">{MOCK_EXAM_SIZE} 题</span>打乱
            {bankSize < MOCK_EXAM_SIZE ? `（当前题库只有 ${bankSize} 题，先取全部；正式题库导入后自动抽 25 题）` : ''}
          </li>
          <li>
            每题 <span className="font-semibold text-ink">{MOCK_SECONDS_PER_QUESTION} 秒</span>，顶部显示倒计时；
            <span className="font-semibold text-ink">时间到自动交卷</span>
          </li>
          <li>作答时不显示答案；交卷后统一出分，并逐题查看答案与解析（和平时练习一致）；中途退出会保留进度可续答</li>
          <li>交卷后出分：客观题得分 + 各章节表现（正确率低的排前面，方便查漏）</li>
          <li>答错和自评"忘了"的题自动进入错题本与复习计划</li>
        </ul>
      </Card>

      <Button block size="lg" disabled={count === 0 || starting} onClick={start}>
        <Timer size={18} /> {starting ? '正在准备…' : `开始模拟考（${count} 题 · ${timeText(totalSec)}）`}
      </Button>
      <p className="mt-3 text-center text-xs text-ink-3">当前题库为占位示例题；正式题库在 S5 导入后自动按 25 题 / 每题 20 秒出卷</p>
    </div>
  )
}
