import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play, Trash2 } from 'lucide-react'
import { Button, Card, EmptyState, Pill, TopBar, toast } from '../components/ui'
import { getQuestion, isDemoQuestion } from '../content'
import type { Question } from '../content/types'
import * as repo from '../db/repositories'
import type { QuestionStateRecord } from '../db/schema'
import { TYPE_LABEL } from '../features/quiz/labels'
import { createQuizSession } from '../features/quiz/quizService'

interface Item {
  q: Question
  state: QuestionStateRecord
}

// 错题本：做错的题自动进来；连续答对 2 次且掌握后自动移出；也可手动移出或单题重练
export default function WrongBookPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Item[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const states = await repo.getWrongBook()
    const list: Item[] = []
    for (const state of states) {
      const q = getQuestion(state.questionId)
      if (q) list.push({ q, state })
    }
    list.sort((a, b) => (b.state.lastAt ?? 0) - (a.state.lastAt ?? 0))
    setItems(list)
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function start(qs: Question[], title: string) {
    if (qs.length === 0) return
    const s = await createQuizSession({ mode: 'wrong', title, questions: qs })
    navigate(`/quiz/session/${s.id}`)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title="错题本" />

      {loaded && items.length === 0 ? (
        <EmptyState emoji="🌱" title="错题本空空的" description="做错的题会自动进来；连续答对 2 次且掌握后自动移出" />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm leading-snug text-ink-2">共 {items.length} 道错题 · 连续答对 2 次且掌握后自动移出</p>
            <Button size="sm" className="shrink-0" onClick={() => start(items.map((i) => i.q), '错题本 · 重练')}>
              <Play size={15} /> 全部重练
            </Button>
          </div>

          <div className="grid gap-3">
            {items.map(({ q, state }) => (
              <Card key={q.id}>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
                  <Pill tone="error">错 {state.wrongCount} 次</Pill>
                  {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
                </div>
                <p className="line-clamp-2 text-[15px] leading-relaxed text-ink">{q.stem}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => start([q], `错题重练 · ${TYPE_LABEL[q.type]}`)}>
                    练这题
                  </Button>
                  <button
                    type="button"
                    onClick={async () => {
                      await repo.updateQuestionState(q.id, { inWrongBook: false })
                      toast('已移出错题本')
                      load()
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-2xl px-3 text-sm font-semibold text-ink-3 active:opacity-70"
                  >
                    <Trash2 size={15} /> 移出
                  </button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
