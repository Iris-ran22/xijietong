import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play, Star } from 'lucide-react'
import { Button, Card, EmptyState, Pill, TopBar, toast } from '../components/ui'
import { getQuestion, isDemoQuestion } from '../content'
import type { Question } from '../content/types'
import * as repo from '../db/repositories'
import { TYPE_LABEL } from '../features/quiz/labels'
import { createQuizSession } from '../features/quiz/quizService'

// 题目收藏夹：答题页右上角星标收藏的题会出现在这里
export default function FavoritesPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Question[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const ids = await repo.getFavorites()
    const list: Question[] = []
    for (const id of ids) {
      const q = getQuestion(id)
      if (q) list.push(q)
    }
    setItems(list)
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function start(qs: Question[]) {
    if (qs.length === 0) return
    const s = await createQuizSession({ mode: 'favorite', title: '收藏夹 · 重练', questions: qs })
    navigate(`/quiz/session/${s.id}`)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-4xl px-4 pb-10">
      <TopBar title="收藏夹" />

      {loaded && items.length === 0 ? (
        <EmptyState
          emoji="⭐"
          title="还没有收藏题目"
          description="做题时点右上角的星星，就能把这道题收藏到这里"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate('/quiz')}>
              去刷题
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-2">共收藏 {items.length} 道题</p>
            <Button size="sm" className="shrink-0" onClick={() => start(items)}>
              <Play size={15} /> 全部重练
            </Button>
          </div>

          <div className="grid gap-3">
            {items.map((q) => (
              <Card key={q.id}>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <Pill tone="lavender">{TYPE_LABEL[q.type]}</Pill>
                  {isDemoQuestion(q) && <Pill tone="neutral">示例</Pill>}
                  {q.tags?.includes('口腔重点') && <Pill tone="pink">口腔重点</Pill>}
                </div>
                <p className="line-clamp-2 text-[15px] leading-relaxed text-ink">{q.stem}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => start([q])}>
                    练这题
                  </Button>
                  <button
                    type="button"
                    onClick={async () => {
                      await repo.updateQuestionState(q.id, { favorite: false })
                      toast('已取消收藏')
                      load()
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-2xl px-3 text-sm font-semibold text-ink-3 active:opacity-70"
                  >
                    <Star size={15} /> 取消收藏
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
