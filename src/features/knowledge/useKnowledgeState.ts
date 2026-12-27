// 知识点卡状态（收藏 / 已掌握 / 需复习）—— 存 cardState 表，并与复习排程 schedules 联动
import { create } from 'zustand'
import type { CardStateRecord, Mastery } from '../../db/schema'
import * as repo from '../../db/repositories'
import { applyRating, createSchedule } from '../../lib/scheduler'
import { toDateKey } from '../../lib/dates'

interface KnowledgeStateStore {
  states: Record<string, CardStateRecord>
  loaded: boolean
  load: () => Promise<void>
  toggleFavorite: (id: string) => Promise<boolean>
  /** 已掌握：掌握度至少提到 2，并确保进入复习排程（没有排程则从 stage 0 开始，明天复习） */
  markMastered: (id: string) => Promise<void>
  /** 需复习：掌握度清零，排程回到 stage 0（按"忘了"处理），明天出现在今日任务 */
  markNeedReview: (id: string) => Promise<void>
}

export const useKnowledgeState = create<KnowledgeStateStore>((set, get) => ({
  states: {},
  loaded: false,

  load: async () => {
    const all = await repo.getAllCardStates()
    const map: Record<string, CardStateRecord> = {}
    for (const s of all) map[s.knowledgeId] = s
    set({ states: map, loaded: true })
  },

  toggleFavorite: async (id) => {
    const cur = get().states[id] ?? repo.defaultCardState(id)
    const next = await repo.updateCardState(id, { favorite: !cur.favorite })
    set({ states: { ...get().states, [id]: next } })
    return next.favorite
  },

  markMastered: async (id) => {
    const now = Date.now()
    const today = toDateKey(now)
    const settings = await repo.getSettings()
    const cur = get().states[id] ?? repo.defaultCardState(id)
    const next = await repo.updateCardState(id, {
      mastery: Math.max(2, cur.mastery) as Mastery,
      learnedAt: cur.learnedAt ?? now,
      lastAt: now,
    })
    const sched = await repo.getSchedule('card', id)
    if (!sched) {
      await repo.saveSchedule(createSchedule('card', id, today, settings.examDate, now))
    }
    set({ states: { ...get().states, [id]: next } })
  },

  markNeedReview: async (id) => {
    const now = Date.now()
    const today = toDateKey(now)
    const settings = await repo.getSettings()
    const next = await repo.updateCardState(id, { mastery: 0, lastAt: now })
    const sched = await repo.getSchedule('card', id)
    if (sched) {
      await repo.saveSchedule(applyRating(sched, 'forgot', today, settings.examDate, { now }))
    } else {
      const created = createSchedule('card', id, today, settings.examDate, now)
      await repo.saveSchedule({ ...created, lapses: 1, lastRating: 'forgot', lastReviewAt: today })
    }
    set({ states: { ...get().states, [id]: next } })
  },
}))
