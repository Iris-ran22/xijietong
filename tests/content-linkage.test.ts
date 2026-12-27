// 内容分组、知识卡完整性与 3D 结构匹配测试（用正式内容文件，只读断言）
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ALL_CARDS,
  ALL_QUESTIONS,
  CHAPTERS,
  QUIZ_QUESTIONS,
  getQuestionsByKnowledge,
  getShishiQuestions,
  isShishiQuestion,
} from '../src/content'
import { matchStructuresInText } from '../src/features/anatomy3d/structureMatch'

const idx = JSON.parse(readFileSync(join(process.cwd(), 'public/models/structure-index.json'), 'utf8')) as Record<
  string,
  [string, string, string][]
>

describe('题库分组：实物复习看图题不参与做题', () => {
  it('题目总数 = 做题 469 + 实物复习 81 = 550', () => {
    expect(ALL_QUESTIONS.length).toBe(550)
    expect(QUIZ_QUESTIONS.length).toBe(469)
    expect(getShishiQuestions().length).toBe(81)
    expect(ALL_QUESTIONS.length).toBe(QUIZ_QUESTIONS.length + getShishiQuestions().length)
  })

  it('做题题库里没有任何实物复习题，实物复习题全部是带图片的', () => {
    expect(QUIZ_QUESTIONS.some(isShishiQuestion)).toBe(false)
    expect(QUIZ_QUESTIONS.some((q) => q.id.startsWith('q-ss-'))).toBe(false)
    for (const q of getShishiQuestions()) {
      expect(isShishiQuestion(q)).toBe(true)
      expect(q.image?.startsWith('questions/shishi/')).toBe(true)
      expect(q.type).toBe('term')
    }
  })
})

describe('知识卡完整性与覆盖', () => {
  it('共 49 张知识卡，每张五个视角和口诀都有内容', () => {
    expect(ALL_CARDS.length).toBe(49)
    for (const c of ALL_CARDS) {
      expect(c.summary.trim().length, `${c.id} summary`).toBeGreaterThan(5)
      expect(c.holistic.trim().length, `${c.id} holistic`).toBeGreaterThan(3)
      expect(c.understanding.trim().length, `${c.id} understanding`).toBeGreaterThan(3)
      expect(c.mnemonic?.口诀?.trim().length, `${c.id} 口诀`).toBeGreaterThan(3)
      expect(c.mnemonic?.逐句解释?.length ?? 0, `${c.id} 逐句解释`).toBeGreaterThan(0)
      const localValues = Object.values(c.local ?? {}).filter((v) => typeof v === 'string' && v.trim())
      expect(localValues.length, `${c.id} local`).toBeGreaterThan(0)
    }
  })

  it('每一章的每一节都有至少一张知识卡（没有“暂无内容”）', () => {
    for (const ch of CHAPTERS) {
      for (const sec of ch.sections) {
        const has = ALL_CARDS.some((c) => c.chapter === ch.id && c.section === sec.id)
        expect(has, `${ch.id}/${sec.id} ${sec.title}`).toBe(true)
      }
    }
  })

  it('教材知识卡的连题（linkedQuestions）能通过 getQuestionsByKnowledge 查到', () => {
    const qs = getQuestionsByKnowledge('k-tb-004')
    expect(qs.length).toBe(10)
    expect(qs.some((q) => q.id === 'q-t1-m04')).toBe(true)
    expect(qs.every((q) => !isShishiQuestion(q))).toBe(true)
  })
})

describe('题目解析里的 3D 结构匹配', () => {
  it('结构索引包含 1000 个以上候选名', () => {
    expect(Object.keys(idx).length).toBeGreaterThan(1000)
  })
  it('空文字返回空', () => {
    expect(matchStructuresInText('   ', idx)).toEqual([])
  })
  it('“下颌骨”匹配到下颌骨', () => {
    const hits = matchStructuresInText('下颌骨位于面颅，是唯一能活动的骨', idx)
    expect(hits.some((h) => h.zh === '下颌骨' && h.pkg === 'skull')).toBe(true)
  })
  it('“二尖瓣复合体”能匹配到心脏模型里的二尖瓣相关结构', () => {
    const hits = matchStructuresInText('二尖瓣复合体由二尖瓣环、二尖瓣、腱索和乳头肌构成，功能异常时左心室血液逆流回左心房。', idx)
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.length).toBeLessThanOrEqual(4)
    expect(hits.some((h) => h.zh.includes('二尖瓣'))).toBe(true)
  })
  it('长名优先且不重复：先匹配“左心室后乳头肌”而不是拆成“左心室”', () => {
    const hits = matchStructuresInText('左心室后乳头肌位于左心室后壁', idx)
    expect(hits[0].zh).toBe('左心室后乳头肌')
    expect(new Set(hits.map((h) => h.zh)).size).toBe(hits.length)
  })
})
