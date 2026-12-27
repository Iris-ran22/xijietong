import type { QuestionType } from '../../content/types'

/** 题型短标签（列表页用） */
export const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  blank: '填空',
  term: '名词解释',
  short: '简答',
}
