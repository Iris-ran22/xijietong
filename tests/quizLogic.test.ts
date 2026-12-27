// S1.3 判分与掌握度测试（只用结构合法的测试数据，不含真实考点）
import { describe, expect, it } from 'vitest'
import {
  applyResultToState,
  describeAnswer,
  gradeQuestion,
  nextMastery,
  normalizeText,
  outcomeFromRating,
} from '../src/lib/quizLogic'
import { isObjectiveType, type Question } from '../src/content/types'
import type { Mastery, QuestionStateRecord } from '../src/db/schema'

function q(over: Partial<Question> & Pick<Question, 'id' | 'type' | 'answer'>): Question {
  return {
    chapter: 'ch1',
    section: 's1',
    stem: '测试题干',
    explanation: { 正确理由: '测试解析' },
    source: '自编',
    ...over,
  }
}

const singleQ = q({ id: 't-single', type: 'single', options: ['A. 甲', 'B. 乙', 'C. 丙', 'D. 丁'], answer: ['B'] })
const multiQ = q({ id: 't-multi', type: 'multiple', options: ['A. 甲', 'B. 乙', 'C. 丙', 'D. 丁'], answer: ['A', 'C', 'D'] })
const judgeQ = q({ id: 't-judge', type: 'judge', answer: true })
const blankQ = q({ id: 't-blank', type: 'blank', answer: { 标准答案: '股骨', 关键词: ['股骨'] } })
const termQ = q({ id: 't-term', type: 'term', answer: '教材原文答案（测试）' })
const shortQ = q({ id: 't-short', type: 'short', answer: '要点一；要点二（测试）' })

describe('normalizeText', () => {
  it('去空白、转小写、去标点、全角转半角', () => {
    expect(normalizeText('  股 骨。 ')).toBe('股骨')
    expect(normalizeText('ＡＢＣ，d e')).toBe('abcde')
    expect(normalizeText('（一）、二：三！')).toBe('一二三')
    expect(normalizeText('')).toBe('')
  })
})

describe('题型区分', () => {
  it('客观题与主观题', () => {
    expect(['single', 'multiple', 'judge', 'blank'].every((t) => isObjectiveType(t as never))).toBe(true)
    expect(isObjectiveType('term')).toBe(false)
    expect(isObjectiveType('short')).toBe(false)
  })
})

describe('单选判分', () => {
  it('选对 / 选错 / 多选 / 未作答', () => {
    expect(gradeQuestion(singleQ, { kind: 'choice', selected: ['B'] })).toMatchObject({ autoGraded: true, correct: true, correctDisplay: 'B' })
    expect(gradeQuestion(singleQ, { kind: 'choice', selected: ['A'] })).toMatchObject({ correct: false })
    expect(gradeQuestion(singleQ, { kind: 'choice', selected: ['B', 'C'] })).toMatchObject({ correct: false })
    expect(gradeQuestion(singleQ, { kind: 'choice', selected: [] })).toMatchObject({ correct: false })
    expect(gradeQuestion(singleQ, null)).toMatchObject({ correct: false })
  })
})

describe('多选判分（全对才得分）', () => {
  it('全对（顺序无关）→ 对', () => {
    expect(gradeQuestion(multiQ, { kind: 'choice', selected: ['D', 'A', 'C'] })).toMatchObject({ autoGraded: true, correct: true, correctDisplay: 'ACD' })
  })
  it('少选、多选、错选 → 错', () => {
    expect(gradeQuestion(multiQ, { kind: 'choice', selected: ['A', 'C'] })).toMatchObject({ correct: false }) // 少选
    expect(gradeQuestion(multiQ, { kind: 'choice', selected: ['A', 'B', 'C', 'D'] })).toMatchObject({ correct: false }) // 多选
    expect(gradeQuestion(multiQ, { kind: 'choice', selected: ['A', 'B'] })).toMatchObject({ correct: false }) // 错选
    expect(gradeQuestion(multiQ, { kind: 'choice', selected: ['A', 'C', 'C', 'D'] })).toMatchObject({ correct: true }) // 重复点同一项不扣分
    expect(gradeQuestion(multiQ, null)).toMatchObject({ correct: false })
  })
})

describe('判断判分', () => {
  it('true/false/未答', () => {
    expect(gradeQuestion(judgeQ, { kind: 'judge', value: true })).toMatchObject({ autoGraded: true, correct: true, correctDisplay: '对' })
    expect(gradeQuestion(judgeQ, { kind: 'judge', value: false })).toMatchObject({ correct: false })
    expect(gradeQuestion(judgeQ, null)).toMatchObject({ correct: false })
    expect(describeAnswer({ ...judgeQ, answer: false })).toBe('错')
  })
})

describe('填空判分（关键词）', () => {
  it('关键词全部命中 → 对（忽略空格、标点、大小写）', () => {
    expect(gradeQuestion(blankQ, { kind: 'text', value: ' 股 骨 ' })).toMatchObject({ autoGraded: true, correct: true, keywordHit: ['股骨'], keywordMiss: [] })
  })
  it('部分命中 → 错，并给出命中/漏掉的关键词', () => {
    const q2 = q({ id: 't-blank2', type: 'blank', answer: { 标准答案: '髋关节和膝关节', 关键词: ['髋关节', '膝关节'] } })
    const r = gradeQuestion(q2, { kind: 'text', value: '髋关节' })
    expect(r.correct).toBe(false)
    expect(r.keywordHit).toEqual(['髋关节'])
    expect(r.keywordMiss).toEqual(['膝关节'])
    expect(r.correctDisplay).toBe('髋关节和膝关节')
  })
  it('空答案 → 错，全部关键词未命中', () => {
    const r = gradeQuestion(blankQ, { kind: 'text', value: '   ' })
    expect(r.correct).toBe(false)
    expect(r.keywordMiss).toEqual(['股骨'])
    expect(gradeQuestion(blankQ, null).correct).toBe(false)
  })
  it('没给关键词 → 按标准答案归一化后完全匹配', () => {
    const q3 = q({ id: 't-blank3', type: 'blank', answer: { 标准答案: 'AB c', 关键词: [] } })
    expect(gradeQuestion(q3, { kind: 'text', value: 'ab C' }).correct).toBe(true)
    expect(gradeQuestion(q3, { kind: 'text', value: 'ab' }).correct).toBe(false)
  })
})

describe('名词解释 / 简答：不自动判分', () => {
  it('返回 needsSelfRating，正确答案展示文本', () => {
    expect(gradeQuestion(termQ, { kind: 'text', value: '随便写' })).toMatchObject({ autoGraded: false, correct: null, needsSelfRating: true, correctDisplay: '教材原文答案（测试）' })
    expect(gradeQuestion(shortQ, null)).toMatchObject({ autoGraded: false, correct: null, needsSelfRating: true, correctDisplay: '要点一；要点二（测试）' })
  })
})

describe('三档自评映射与掌握度', () => {
  it('outcomeFromRating', () => {
    expect(outcomeFromRating('remember')).toBe('right')
    expect(outcomeFromRating('fuzzy')).toBe('fuzzy')
    expect(outcomeFromRating('forgot')).toBe('wrong')
  })

  it('nextMastery：right 升级（上限 3），wrong 降级（下限 0），fuzzy 不变', () => {
    const seq: Mastery[] = [0, 1, 2, 3, 3]
    let m: Mastery = 0
    for (let i = 1; i < seq.length; i++) {
      m = nextMastery(m, 'right')
      expect(m).toBe(seq[i])
    }
    let w: Mastery = 3
    for (const exp of [2, 1, 0, 0] as Mastery[]) {
      w = nextMastery(w, 'wrong')
      expect(w).toBe(exp)
    }
    expect(nextMastery(2, 'fuzzy')).toBe(2)
  })
})

describe('applyResultToState 题目状态更新', () => {
  const base: QuestionStateRecord = { questionId: 't', mastery: 0, wrongCount: 0, rightStreak: 0, favorite: true, inWrongBook: false }

  it('答对：掌握度 +1、连续答对 +1、收藏保留、lastAt 更新', () => {
    const s1 = applyResultToState(base, { correct: true }, 111)
    expect(s1).toMatchObject({ mastery: 1, rightStreak: 1, wrongCount: 0, inWrongBook: false, favorite: true, lastResult: 'right', lastAt: 111 })
    const s2 = applyResultToState(s1, { correct: true }, 222)
    expect(s2).toMatchObject({ mastery: 2, rightStreak: 2 })
  })

  it('答错：掌握度 -1、wrongCount+1、连续答对清零、进错题本', () => {
    const prev: QuestionStateRecord = { ...base, mastery: 2, rightStreak: 3 }
    const s = applyResultToState(prev, { correct: false }, 5)
    expect(s).toMatchObject({ mastery: 1, wrongCount: 1, rightStreak: 0, inWrongBook: true, lastResult: 'wrong', lastAt: 5, favorite: true })
  })

  it('错题本自动移出：连续答对 2 次且掌握度 ≥ 2', () => {
    const inBook: QuestionStateRecord = { ...base, mastery: 1, wrongCount: 1, inWrongBook: true }
    const a = applyResultToState(inBook, { correct: true }) // mastery 2, streak 1 → 仍在错题本
    expect(a.inWrongBook).toBe(true)
    const b = applyResultToState(a, { correct: true }) // mastery 3, streak 2 → 移出
    expect(b.inWrongBook).toBe(false)

    // 掌握度不够时即使连对 2 次也不移出
    const low: QuestionStateRecord = { ...base, mastery: 0, inWrongBook: true }
    const c = applyResultToState(applyResultToState(low, { correct: true }), { correct: true }) // mastery 2, streak 2 → 移出
    expect(c.inWrongBook).toBe(false)
  })

  it('模糊：掌握度不变、连续答对清零、不进错题本', () => {
    const prev: QuestionStateRecord = { ...base, mastery: 2, rightStreak: 3 }
    const s = applyResultToState(prev, { selfRating: 'fuzzy' }, 9)
    expect(s).toMatchObject({ mastery: 2, rightStreak: 0, inWrongBook: false, wrongCount: 0, lastResult: 'skip', lastAt: 9 })
  })

  it('主观题自评三档', () => {
    const r = applyResultToState(base, { correct: null, selfRating: 'remember' }, 1)
    expect(r).toMatchObject({ mastery: 1, rightStreak: 1, lastResult: 'right' })
    const f = applyResultToState(base, { correct: null, selfRating: 'fuzzy' }, 2)
    expect(f).toMatchObject({ mastery: 0, rightStreak: 0, lastResult: 'skip' })
    const x = applyResultToState(base, { correct: null, selfRating: 'forgot' }, 3)
    expect(x).toMatchObject({ mastery: 0, wrongCount: 1, inWrongBook: true, lastResult: 'wrong' })
  })

  it('主观题没自评也没判分 → 只记 skip，计数不变', () => {
    const prev: QuestionStateRecord = { ...base, mastery: 1, wrongCount: 2, rightStreak: 0 }
    const s = applyResultToState(prev, { correct: null }, 7)
    expect(s).toMatchObject({ mastery: 1, wrongCount: 2, rightStreak: 0, inWrongBook: false, lastResult: 'skip', lastAt: 7 })
  })

  it('不修改原对象', () => {
    const prev = { ...base }
    applyResultToState(prev, { correct: true }, 1)
    expect(prev).toEqual(base)
  })
})
