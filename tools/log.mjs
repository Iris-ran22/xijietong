#!/usr/bin/env node
// 系解通 · 生成/打开当天开发日志
// 用法：npm run log
// 作用：如果 开发日志/YYYY-MM-DD.md 不存在，就按模板新建，并把最近一篇日志里
//       没做完的「待办事项」和「明日第一步」自动接力过来；已存在则只提示路径。
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const logDir = join(root, '开发日志')
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
const file = join(logDir, `${date}.md`)

mkdirSync(logDir, { recursive: true })

if (existsSync(file)) {
  console.log(`📒 今天的开发日志已存在：\n   ${file}`)
  process.exit(0)
}

// 找最近一篇旧日志，接力待办与明日第一步
let pendingTodos = []
let nextStep = ''
const oldLogs = readdirSync(logDir)
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f) && f < `${date}.md`)
  .sort()
if (oldLogs.length > 0) {
  const prev = readFileSync(join(logDir, oldLogs[oldLogs.length - 1]), 'utf8')
  const todoBlock = (prev.match(/## 待办事项[\s\S]*?(?=\n## |\n*$)/) || [''])[0]
  pendingTodos = todoBlock
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- [ ]'))
  const nextBlock = (prev.match(/## 明日第一步[\s\S]*?(?=\n## |\n*$)/) || [''])[0]
  nextStep = nextBlock
    .split('\n')
    .slice(1)
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
}

const todos = pendingTodos.length > 0 ? pendingTodos.join('\n') : '- [ ] （待填写）'
const tomorrow = nextStep || '（待填写）'

const content = `# ${date} 开发日志

## 今日完成
- （待填写：[S编号] 做了什么（验证：怎么验证的））

## 待办事项（没做完的滚动到明天）
${todos}

## 问题与决定
- （待填写）

## 明日第一步
${tomorrow}
`

writeFileSync(file, content, 'utf8')
console.log(`📒 已新建今天的开发日志（已自动接力上一篇的待办）：\n   ${file}`)
