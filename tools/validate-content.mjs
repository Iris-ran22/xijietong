#!/usr/bin/env node
// 系解通 · 内容校验脚本（规则见 docs/04-内容规范.md 第四节）
// 用法：npm run validate:content
// 检查 src/content/knowledge/*.json（知识点卡数组）与 src/content/questions/*.json（题目数组）
// 错误（必须修）→ 退出码 1；警告（登记待办）→ 列出但不阻断
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const contentDir = join(root, 'src', 'content')

const errors = []
const warnings = []
const err = (where, msg) => errors.push(`${where}：${msg}`)
const warn = (where, msg) => warnings.push(`${where}：${msg}`)

// ── 1. 解析章节树（chapters.ts）──
function parseChapters() {
  const text = readFileSync(join(contentDir, 'chapters.ts'), 'utf8')
  const chapters = new Set()
  const sections = new Map() // sectionId -> chapterId
  let cur = null
  for (const line of text.split('\n')) {
    const c = line.match(/id:\s*'(ch[0-9]+)'/)
    if (c) cur = c[1]
    const s = line.match(/\{\s*id:\s*'(s[0-9-]+)',\s*title:/)
    if (s && cur) sections.set(s[1], cur)
  }
  for (const ch of new Set(sections.values())) chapters.add(ch)
  return { chapters, sections }
}
const { chapters, sections } = parseChapters()
if (sections.size === 0) err('chapters.ts', '没解析到任何章节，章节树格式可能被改动')

// ── 2. 读取内容文件 ──
function loadDir(dir) {
  const full = join(contentDir, dir)
  if (!existsSync(full)) return []
  const items = []
  for (const f of readdirSync(full).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const data = JSON.parse(readFileSync(join(full, f), 'utf8'))
      const list = Array.isArray(data) ? data : [data]
      for (const item of list) items.push({ file: `${dir}/${f}`, item })
    } catch (e) {
      err(`${dir}/${f}`, `JSON 解析失败：${e.message}`)
    }
  }
  return items
}
const cards = loadDir('knowledge')
const questions = loadDir('questions')

// ── 3. 校验知识点卡 ──
const cardIds = new Set()
const TYPE_LABEL = { single: '单选', multiple: '多选', judge: '判断', blank: '填空', term: '名词解释', short: '简答' }
for (const { file, item: c } of cards) {
  const where = `${file} [${c?.id ?? '无id'}]`
  if (!c || typeof c !== 'object') {
    err(where, '不是对象')
    continue
  }
  if (!c.id || typeof c.id !== 'string') err(where, '缺少 id')
  else if (c.id.startsWith('demo-')) err(where, '正式内容目录里不允许 demo- 开头的 id')
  else if (cardIds.has(c.id)) err(where, 'id 重复')
  else cardIds.add(c.id)
  if (!c.title?.trim()) err(where, 'title 为空')
  if (!chapters.has(c.chapter)) err(where, `chapter「${c.chapter}」不在章节树里`)
  if (sections.get(c.section) !== c.chapter) err(where, `section「${c.section}」不属于 ${c.chapter}`)
  if (![1, 2, 3].includes(c.examWeight)) err(where, 'examWeight 必须是 1/2/3')
  for (const k of ['summary', 'holistic', 'understanding']) {
    if (!c[k]?.trim()) err(where, `${k} 为空`)
    else if (c[k].trim() === '待补充') warn(where, `${k} 标了"待补充"`)
  }
  if (!c.mnemonic?.口诀?.trim()) err(where, 'mnemonic.口诀 为空')
  if (!Array.isArray(c.mnemonic?.逐句解释) || c.mnemonic.逐句解释.filter((x) => x?.trim()).length === 0) err(where, '口诀缺少逐句解释')
  if (!c.local || Object.values(c.local).every((v) => !v?.trim())) warn(where, 'local 局部记忆没有任何字段')
  if (!Array.isArray(c.source) || c.source.length === 0) err(where, 'source 来源为空')
  if (c.quoteStatus && !['已核对', '待核对', '不适用'].includes(c.quoteStatus)) err(where, `quoteStatus「${c.quoteStatus}」不合法`)
  for (const qid of c.linkedQuestions ?? []) {
    if (!questions.some((q) => q.item?.id === qid)) err(where, `linkedQuestions 指向不存在的题「${qid}」`)
  }
}

// ── 4. 校验题目 ──
const qIds = new Set()
const OPT_RE = /^\s*([A-Za-z])[.、．:：)）]\s*.+/
function optionLetters(q) {
  const letters = []
  for (const o of q.options ?? []) {
    const m = String(o).match(OPT_RE)
    if (m) letters.push(m[1].toUpperCase())
  }
  return letters
}
for (const { file, item: q } of questions) {
  const where = `${file} [${q?.id ?? '无id'}]`
  if (!q || typeof q !== 'object') {
    err(where, '不是对象')
    continue
  }
  if (!q.id || typeof q.id !== 'string') err(where, '缺少 id')
  else if (q.id.startsWith('demo-')) err(where, '正式内容目录里不允许 demo- 开头的 id')
  else if (qIds.has(q.id)) err(where, 'id 重复')
  else qIds.add(q.id)
  if (!TYPE_LABEL[q.type]) err(where, `type「${q.type}」不合法`)
  if (!q.stem?.trim()) err(where, 'stem 题干为空')
  if (!chapters.has(q.chapter)) err(where, `chapter「${q.chapter}」不在章节树里`)
  if (sections.get(q.section) !== q.chapter) err(where, `section「${q.section}」不属于 ${q.chapter}`)

  const letters = optionLetters(q)
  if (q.type === 'single' || q.type === 'multiple') {
    if (!Array.isArray(q.options) || q.options.length < 2) err(where, '选项少于 2 个')
    if (letters.length !== (q.options?.length ?? 0)) err(where, '有选项不是「A. 」开头或字母无法识别')
    const ans = q.answer
    if (!Array.isArray(ans)) err(where, 'answer 应为字母数组')
    else {
      if (q.type === 'single' && ans.length !== 1) err(where, '单选题答案必须恰好 1 个')
      if (q.type === 'multiple' && ans.length < 2) err(where, '多选题答案至少 2 个')
      if (new Set(ans).size !== ans.length) err(where, '答案有重复字母')
      for (const a of ans) if (!letters.includes(a)) err(where, `答案「${a}」不在选项里`)
    }
  } else if (q.type === 'judge') {
    if (typeof q.answer !== 'boolean') err(where, '判断题 answer 必须是 true/false')
  } else if (q.type === 'blank') {
    if (!q.answer || typeof q.answer !== 'object' || !q.answer.标准答案?.trim()) err(where, '填空题缺少 标准答案')
    else if (!Array.isArray(q.answer.关键词) || q.answer.关键词.length === 0) err(where, '填空题缺少 关键词')
  } else if (q.type === 'term' || q.type === 'short') {
    if (!q.answer || typeof q.answer !== 'string' || !q.answer.trim()) err(where, '答案文本为空')
  }

  const why = q.explanation?.正确理由
  if (!why?.trim()) err(where, 'explanation.正确理由 为空')
  else if (why.trim().length < 10) warn(where, '解析过短（<10 字）')
  if (!q.source?.trim()) err(where, 'source 来源为空')

  if (q.type === 'term' || q.type === 'short') {
    const tq = q.textbookQuote
    if (!tq) err(where, '缺少 textbookQuote（教材原文出处与核对状态）')
    else {
      if (!tq.出处?.trim()) err(where, 'textbookQuote.出处 为空')
      if (!['已核对', '待核对', '不适用'].includes(tq.核对状态)) err(where, 'textbookQuote.核对状态 不合法')
      if (tq.核对状态 === '待核对') warn(where, '教材原文待核对（请用户翻书确认）')
    }
  }
  for (const kid of q.knowledgeIds ?? []) {
    if (!cardIds.has(kid)) err(where, `knowledgeIds 指向不存在的知识点卡「${kid}」`)
  }
  if (q.image) {
    const imgPath = join(root, 'public', q.image.replace(/^\.?\//, ''))
    if (!existsSync(imgPath)) err(where, `image 文件不存在：public/${q.image}`)
  }
  if (q.refImage) {
    const refPath = join(root, 'public', q.refImage.replace(/^\.?\//, ''))
    if (!existsSync(refPath)) err(where, `refImage 文件不存在：public/${q.refImage}`)
  }
}

// ── 5. 反向检查：卡片的 linkedQuestions ──
for (const { file, item: c } of cards) {
  for (const qid of c.linkedQuestions ?? []) {
    if (!qIds.has(qid)) err(`${file} [${c.id}]`, `linkedQuestions 指向不存在的题「${qid}」`)
  }
}

// ── 6. 汇总输出 ──
const byChapter = {}
for (const { item: q } of questions) {
  if (!q?.chapter) continue
  byChapter[q.chapter] ??= {}
  byChapter[q.chapter][TYPE_LABEL[q.type] ?? q.type] = (byChapter[q.chapter][TYPE_LABEL[q.type] ?? q.type] ?? 0) + 1
}
console.log('── 内容校验 ──')
console.log(`知识点卡：${cards.length} 张 ｜ 题目：${questions.length} 道`)
if (questions.length === 0 && cards.length === 0) {
  console.log('（还没有正式内容文件：src/content/knowledge/*.json、src/content/questions/*.json）')
}
for (const [ch, m] of Object.entries(byChapter)) {
  console.log(`  ${ch}：${Object.entries(m).map(([t, n]) => `${t}${n}`).join('、')}`)
}
if (warnings.length) {
  console.log(`\n⚠️ 警告 ${warnings.length} 条（登记待办，不阻断）：`)
  for (const w of warnings.slice(0, 30)) console.log('  - ' + w)
  if (warnings.length > 30) console.log(`  … 另有 ${warnings.length - 30} 条`)
}
if (errors.length) {
  console.log(`\n❌ 错误 ${errors.length} 条（必须修）：`)
  for (const e of errors.slice(0, 60)) console.log('  - ' + e)
  if (errors.length > 60) console.log(`  … 另有 ${errors.length - 60} 条`)
  process.exit(1)
}
console.log(`\n✅ 全部通过（警告 ${warnings.length} 条）`)
