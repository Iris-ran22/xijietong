// 系解通 · 内容读取入口（界面只通过这里拿章节、知识卡与题目，不直接 import _demo）
// 正式内容放在 src/content/knowledge/*.json（知识卡数组）与 src/content/questions/*.json（题目数组）；
// 只要出现正式内容文件，就整体替换掉开发期的占位示例（_demo 只在没有正式内容时兜底）。
import { CHAPTERS } from './chapters'
import type { Chapter, KnowledgeCard, Question, Section } from './types'
import { DEMO_KNOWLEDGE } from './_demo/knowledge'
import { DEMO_QUESTIONS } from './_demo/questions'

export { CHAPTERS }

function flattenModules<T>(mods: Record<string, unknown>): T[] {
  const out: T[] = []
  for (const mod of Object.values(mods)) {
    if (Array.isArray(mod)) out.push(...(mod as T[]))
    else if (mod && typeof mod === 'object') out.push(mod as T)
  }
  return out
}

const realKnowledgeModules = import.meta.glob('./knowledge/*.json', { eager: true, import: 'default' })
const realQuestionModules = import.meta.glob('./questions/*.json', { eager: true, import: 'default' })
const REAL_CARDS = flattenModules<KnowledgeCard>(realKnowledgeModules)
const REAL_QUESTIONS = flattenModules<Question>(realQuestionModules)

/** 全部知识卡：有正式内容用正式的，否则用占位示例 */
export const ALL_CARDS: KnowledgeCard[] = REAL_CARDS.length > 0 ? REAL_CARDS : [...DEMO_KNOWLEDGE]

/** 教材知识卡（不含 ch8 实验要点）：实验要点统一放在「刷题」页「实验要点」入口，不参与每日口诀 / 复习计划推荐 */
export const TEXTBOOK_CARDS: KnowledgeCard[] = ALL_CARDS.filter((c) => c.chapter !== 'ch8')

/** 全部题目：有正式内容用正式的，否则用占位示例 */
export const ALL_QUESTIONS: Question[] = REAL_QUESTIONS.length > 0 ? REAL_QUESTIONS : [...DEMO_QUESTIONS]

/** 「实物复习 · 看图认结构」图片题：只做直接浏览，不进做题/模拟考/错题/背题题库（用户 2026-12-27 要求） */
export function isShishiQuestion(q: Pick<Question, 'id' | 'tags'>): boolean {
  return q.id.startsWith('q-ss-') || !!q.tags?.includes('实物复习')
}

/** 实物复习看图认结构题（直接看图片 + 结构名单） */
export function getShishiQuestions(): Question[] {
  return ALL_QUESTIONS.filter(isShishiQuestion)
}

/** 做题题库：排除实物复习图片题 */
export const QUIZ_QUESTIONS: Question[] = ALL_QUESTIONS.filter((q) => !isShishiQuestion(q))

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
  // 两种关联都算：题目上的 knowledgeIds 指向知识卡；知识卡上的 linkedQuestions 指向题目（教材知识点卡用后者）
  const card = getCard(knowledgeId)
  const linked = new Set(card?.linkedQuestions ?? [])
  return ALL_QUESTIONS.filter((q) => linked.has(q.id) || q.knowledgeIds?.includes(knowledgeId))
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

/** 题目全文（用于搜索）：题干 + 选项 + 答案 + 解析 + 教材原文 */
export function questionHaystack(q: Question): string {
  const ans = Array.isArray(q.answer)
    ? q.answer.join(' ')
    : typeof q.answer === 'boolean'
      ? q.answer
        ? '对 正确'
        : '错 错误'
      : typeof q.answer === 'string'
        ? q.answer
        : `${q.answer.标准答案} ${q.answer.关键词.join(' ')}`
  const parts: string[] = [
    q.stem,
    ...(q.options ?? []),
    ans,
    q.explanation.正确理由,
    q.explanation.错项辨析 ?? '',
    q.explanation.记忆提示 ?? '',
    q.explanation.临床联系 ?? '',
    q.textbookQuote?.原文 ?? '',
    q.textbookQuote?.出处 ?? '',
  ]
  return parts.join('\n').toLowerCase()
}

/** 搜索题目：在题干/选项/答案/解析/教材原文里找关键词（空格分隔多个词需全部命中；不含实物复习图片题） */
export function searchQuestions(query: string, questions: Question[] = QUIZ_QUESTIONS): Question[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (terms.length === 0) return []
  return questions.filter((q) => {
    const hay = questionHaystack(q)
    return terms.every((t) => hay.includes(t))
  })
}
