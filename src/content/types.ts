// 系解通 · 内容数据类型（题目等）
// 字段规范见 docs/04-内容规范.md。正式内容与 _demo 占位数据都遵循这些类型。

/** 题型：单选 / 多选 / 判断 / 填空 / 名词解释 / 简答 */
export type QuestionType = 'single' | 'multiple' | 'judge' | 'blank' | 'term' | 'short'

/** 来源标签（界面显示成 Pill） */
export type SourceTag = '人卫10版' | '实验指导' | '老师主观题' | '老师题库' | '自编' | '网络公开资料' | '自编解析'

/** 核对状态 */
export type QuoteStatus = '已核对' | '待核对' | '不适用'

/** 填空题答案 */
export interface BlankAnswer {
  标准答案: string
  关键词: string[]
}

/** 文字解析（正确理由必填，其余可选） */
export interface Explanation {
  正确理由: string
  错项辨析?: string
  记忆提示?: string
  临床联系?: string
}

/** 教材原文引用（名词解释/简答/自编题的依据） */
export interface TextbookQuote {
  原文: string
  出处: string
  核对状态: QuoteStatus
  检索来源?: string[]
  微调说明?: string
}

/** 题目 */
export interface Question {
  id: string
  chapter: string
  section: string
  type: QuestionType
  stem: string
  /** 单选/多选：["A. ……", "B. ……"]；判断题可省略 */
  options?: string[]
  /** 单选/多选：["B"]；判断：true/false；填空：BlankAnswer；名解/简答：文本 */
  answer: string[] | boolean | BlankAnswer | string
  explanation: Explanation
  knowledgeIds?: string[]
  difficulty?: 1 | 2 | 3
  source: SourceTag
  sourceFile?: string
  cohort?: string
  explainSource?: string[]
  tags?: string[]
  /** 图片题（实物辨认）：图片路径，显示在题干上方 */
  image?: string
  /** 图片提示（如“颅底内面观”）：显示在图片左上角的小标签 */
  imageHint?: string
  /** 参考对照图（如课本示意图）：显示在识别结构下方，点击可放大 */
  refImage?: string
  modelIds?: string[]
  textbookQuote?: TextbookQuote
}

/** 是否是自动判分题型 */
export function isObjectiveType(type: QuestionType): boolean {
  return type === 'single' || type === 'multiple' || type === 'judge' || type === 'blank'
}

// ───────────────────────── 章节树与知识点卡 ─────────────────────────

/** 马卡龙色名（用于章节色条、标签） */
export type MacaronColor = 'mint' | 'pink' | 'cream' | 'lavender' | 'sky' | 'coral'

export interface Section {
  id: string
  title: string
}

export interface Chapter {
  id: string
  title: string
  color: MacaronColor
  sections: Section[]
}

/** 局部记忆：单个结构的要点（都可有可无，空的不显示） */
export interface LocalMemory {
  位置?: string
  形态?: string
  毗邻?: string
  血供神经?: string
  临床联系?: string
  标本辨认?: string
}

export interface Mnemonic {
  口诀: string
  逐句解释: string[]
}

export interface Confusable {
  对比项: string
  要点: string[]
}

/** 知识点卡（5 个记忆视角 + 易混对比） */
export interface KnowledgeCard {
  id: string
  chapter: string
  section: string
  title: string
  /** 重要程度 1..3（对应 ★ / ★★ / ★★★） */
  examWeight: 1 | 2 | 3
  /** 口腔专业重点 */
  oral?: boolean
  /** 老师在资料里强调的 */
  teacherStar?: boolean
  summary: string
  holistic: string
  understanding: string
  mnemonic: Mnemonic
  local: LocalMemory
  confusables?: Confusable[]
  linkedQuestions?: string[]
  modelIds?: string[]
  source: string[]
  quoteStatus?: QuoteStatus
}
