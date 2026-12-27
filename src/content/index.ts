// 系解通 · 内容读取入口（界面只通过这里拿章节与知识卡，不直接 import _demo）
// S5 接入正式内容时：在 ALL_CARDS 里合并正式知识卡即可，界面无需改动。
import { CHAPTERS } from './chapters'
import type { Chapter, KnowledgeCard, Question, Section } from './types'
import { DEMO_KNOWLEDGE } from './_demo/knowledge'
import { DEMO_QUESTIONS } from './_demo/questions'

export { CHAPTERS }

/** 全部知识卡（目前只有占位示例；S5 起合并正式内容） */
export const ALL_CARDS: KnowledgeCard[] = [...DEMO_KNOWLEDGE]

/** 全部题目（目前只有占位示例；S5 起合并正式内容） */
export const ALL_QUESTIONS: Question[] = [...DEMO_QUESTIONS]

export function isDemoQuestion(q: Pick<Question, 'id'>): boolean {
  return q.id.startsWith('demo-')
}

export function getQuestion(id: string): Question | undefined {
  return ALL_QUESTIONS.find((q) => q.id === id)
}

export function getQuestionsByChapter(chapterId: string): Question[] {
  return ALL_QUESTIONS.filter((q) => q.chapter === chapterId)
}

export function getQuestionsBySection(chapterId: string, sectionId: string): Question[] {
  return ALL_QUESTIONS.filter((q) => q.chapter === chapterId && q.section === sectionId)
}

export function getQuestionsByKnowledge(knowledgeId: string): Question[] {
  return ALL_QUESTIONS.filter((q) => q.knowledgeIds?.includes(knowledgeId))
}

/** 是否为开发期占位示例（界面显示"示例"标签） */
export function isDemoCard(card: Pick<KnowledgeCard, 'id'>): boolean {
  return card.id.startsWith('demo-')
}

export function getChapter(chapterId: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === chapterId)
}

export function getSection(chapterId: string, sectionId: string): Section | undefined {
  return getChapter(chapterId)?.sections.find((s) => s.id === sectionId)
}

export function getCard(cardId: string): KnowledgeCard | undefined {
  return ALL_CARDS.find((c) => c.id === cardId)
}

export function getCardsByChapter(chapterId: string): KnowledgeCard[] {
  return ALL_CARDS.filter((c) => c.chapter === chapterId)
}

export function getCardsBySection(chapterId: string, sectionId: string): KnowledgeCard[] {
  return ALL_CARDS.filter((c) => c.chapter === chapterId && c.section === sectionId)
}

/** 知识卡全文（用于搜索）：标题 + 5 个视角 + 易混对比 */
export function cardHaystack(card: KnowledgeCard): string {
  const parts: string[] = [card.title, card.summary, card.holistic, card.understanding, card.mnemonic.口诀, ...card.mnemonic.逐句解释]
  for (const v of Object.values(card.local)) if (v) parts.push(v)
  for (const c of card.confusables ?? []) parts.push(c.对比项, ...c.要点)
  return parts.join('\n').toLowerCase()
}

/** 搜索知识点：空格分隔的多个关键词需全部命中 */
export function searchCards(query: string, cards: KnowledgeCard[] = ALL_CARDS): KnowledgeCard[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  return cards.filter((card) => {
    const hay = cardHaystack(card)
    return terms.every((t) => hay.includes(t))
  })
}
