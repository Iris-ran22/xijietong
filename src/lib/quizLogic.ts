// 系解通 · 判分与掌握度
// 规则：单选/多选/判断/填空自动判分；名词解释/简答不自动判分，由用户三档自评。
// 掌握度：0 生疏 · 1 熟悉 · 2 掌握 · 3 已牢记
import type { BlankAnswer, Question } from '../content/types'
import type { Mastery, QuestionStateRecord, SelfRating } from '../db/schema'

/** 用户作答（四种形态） */
export type UserAnswer =
  | { kind: 'choice'; selected: string[] } // 单选/多选：选项字母，如 ['B']、['A','C']
  | { kind: 'judge'; value: boolean } // 判断：true 对 / false 错
  | { kind: 'text'; value: string } // 填空/名解/简答：文字

export interface GradeResult {
  /** 是否自动判分 */
  autoGraded: boolean
  /** 是否正确；主观题（名解/简答）为 null，需要自评 */
  correct: boolean | null
  /** 正确答案的展示文本 */
  correctDisplay: string
  /** 填空：命中的关键词 */
  keywordHit?: string[]
  /** 填空：漏掉的关键词 */
  keywordMiss?: string[]
  /** 是否需要用户三档自评（名解/简答） */
  needsSelfRating?: boolean
}

/** 文本归一化：去空白、统一小写、去掉常见标点、全角转半角 */
export function normalizeText(s: string): string {
  return s
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)) // 全角 → 半角
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，。、；：,.;:!?！？"'“”‘’（）()【】\[\]《》<>—\-_]/g, '')
}

/** 正确答案的展示文本 */
export function describeAnswer(q: Question): string {
  switch (q.type) {
    case 'single':
    case 'multiple':
      return (q.answer as string[]).join('')
    case 'judge':
      return q.answer === true ? '对' : '错'
    case 'blank':
      return (q.answer as BlankAnswer).标准答案
    default:
      return typeof q.answer === 'string' ? q.answer : ''
  }
}

/** 判分：客观题自动判；名解/简答返回 needsSelfRating */
export function gradeQuestion(q: Question, userAnswer: UserAnswer | null | undefined): GradeResult {
  const correctDisplay = describeAnswer(q)

  if (q.type === 'single' || q.type === 'multiple') {
    const answer = q.answer as string[]
    const selected = userAnswer?.kind === 'choice' ? userAnswer.selected : []
    const a = new Set(answer)
    const s = new Set(selected)
    // 单选：选中项恰好等于答案；多选：全对才得分（少选/多选/错选都算错）
    const correct = selected.length > 0 && s.size === a.size && [...s].every((x) => a.has(x)) && (q.type === 'multiple' || selected.length === 1)
    return { autoGraded: true, correct, correctDisplay }
  }

  if (q.type === 'judge') {
    const correct = userAnswer?.kind === 'judge' ? userAnswer.value === (q.answer as boolean) : false
    return { autoGraded: true, correct, correctDisplay }
  }

  if (q.type === 'blank') {
    const ans = q.answer as BlankAnswer
    const text = userAnswer?.kind === 'text' ? userAnswer.value : ''
    const norm = normalizeText(text)
    const keywords = (ans.关键词 ?? []).filter((k) => k.trim().length > 0)
    if (norm.length === 0) {
      return { autoGraded: true, correct: false, correctDisplay, keywordHit: [], keywordMiss: keywords }
    }
    if (keywords.length === 0) {
      // 没给关键词 → 按标准答案完全匹配（归一化后）
      return { autoGraded: true, correct: norm === normalizeText(ans.标准答案), correctDisplay }
    }
    const keywordHit = keywords.filter((k) => norm.includes(normalizeText(k)))
    const keywordMiss = keywords.filter((k) => !norm.includes(normalizeText(k)))
    return { autoGraded: true, correct: keywordMiss.length === 0, correctDisplay, keywordHit, keywordMiss }
  }

  // term / short：不自动判分，翻卡自评
  return { autoGraded: false, correct: null, correctDisplay, needsSelfRating: true }
}

/** 三档自评 → 对错结果 */
export function outcomeFromRating(rating: SelfRating): 'right' | 'fuzzy' | 'wrong' {
  if (rating === 'remember') return 'right'
  if (rating === 'fuzzy') return 'fuzzy'
  return 'wrong'
}

/** 掌握度升降：right +1（上限 3）；wrong -1（下限 0）；fuzzy 不变 */
export function nextMastery(current: Mastery, outcome: 'right' | 'fuzzy' | 'wrong'): Mastery {
  if (outcome === 'right') return Math.min(3, current + 1) as Mastery
  if (outcome === 'wrong') return Math.max(0, current - 1) as Mastery
  return current
}

export interface StateInput {
  /** 自动判分结果（客观题）；主观题传 null/undefined */
  correct?: boolean | null
  /** 主观题自评 */
  selfRating?: SelfRating
}

/**
 * 把一次作答结果更新到题目状态上（返回新对象，不修改原对象）：
 * - right：mastery +1，rightStreak +1；连续答对 2 次且掌握度 ≥ 2 → 自动移出错题本
 * - wrong：mastery -1，wrongCount +1，rightStreak 清零，加入错题本
 * - fuzzy：mastery 不变，rightStreak 清零，不进错题本
 * - 主观题既没判分也没自评：只更新 lastAt，lastResult = 'skip'，计数不变
 */
export function applyResultToState(
  state: QuestionStateRecord,
  input: StateInput,
  now = Date.now(),
): QuestionStateRecord {
  let outcome: 'right' | 'fuzzy' | 'wrong' | null = null
  if (input.selfRating) outcome = outcomeFromRating(input.selfRating)
  else if (input.correct === true) outcome = 'right'
  else if (input.correct === false) outcome = 'wrong'

  if (outcome === null) {
    return { ...state, lastResult: 'skip', lastAt: now }
  }

  if (outcome === 'right') {
    const rightStreak = state.rightStreak + 1
    const mastery = nextMastery(state.mastery, 'right')
    const stillWrong = state.inWrongBook && !(rightStreak >= 2 && mastery >= 2)
    return {
      ...state,
      mastery,
      rightStreak,
      inWrongBook: stillWrong,
      lastResult: 'right',
      lastAt: now,
    }
  }

  if (outcome === 'fuzzy') {
    return {
      ...state,
      rightStreak: 0,
      lastResult: 'skip',
      lastAt: now,
    }
  }

  // wrong
  return {
    ...state,
    mastery: nextMastery(state.mastery, 'wrong'),
    wrongCount: state.wrongCount + 1,
    rightStreak: 0,
    inWrongBook: true,
    lastResult: 'wrong',
    lastAt: now,
  }
}
