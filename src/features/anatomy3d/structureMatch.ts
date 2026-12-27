// 系解通 · 题目解析 ↔ 3D 结构匹配（S6.7）
// 用 public/models/structure-index.json（候选名 → [包, 节点, 中文名]）在题目文字里找出提到的结构
import { publicUrl } from './modelRegistry'

export interface StructureHit {
  pkg: string
  node: string
  zh: string
}

type Entry = [string, string, string]
let indexPromise: Promise<Record<string, Entry[]>> | null = null

export function loadStructureIndex(): Promise<Record<string, Entry[]>> {
  if (!indexPromise) {
    indexPromise = fetch(publicUrl('models/structure-index.json'))
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
  }
  return indexPromise
}

let sortedKeys: string[] | null = null
const cache = new Map<string, StructureHit[]>()

/** 在文字里找提到的 3D 结构（长名优先、不重叠匹配；同一中文名只保留一个，最多 4 个） */
export function matchStructures(text: string): Promise<StructureHit[]> {
  const t = text.trim()
  if (!t) return Promise.resolve([])
  const cached = cache.get(t)
  if (cached) return Promise.resolve(cached)
  return loadStructureIndex().then((idx) => {
    if (!sortedKeys) sortedKeys = Object.keys(idx).sort((a, b) => b.length - a.length)
    const covered = new Uint8Array(t.length)
    const hits: StructureHit[] = []
    const seen = new Set<string>()
    const seenZh = new Set<string>()
    for (const k of sortedKeys) {
      if (k.length < 2) continue
      if (seenZh.has(k)) continue
      let pos = t.indexOf(k)
      while (pos >= 0) {
        let free = true
        for (let i = pos; i < pos + k.length; i++) {
          if (covered[i]) { free = false; break }
        }
        if (free) {
          for (let i = pos; i < pos + k.length; i++) covered[i] = 1
          // 完整同名的结构排前面
          const entries = [...idx[k]].sort((a, b) => Number(b[2] === k) - Number(a[2] === k))
          for (const [pkg, node, zh] of entries) {
            if (hits.length >= 4) break
            const key = pkg + '|' + node
            if (seen.has(key) || seenZh.has(zh)) continue
            seen.add(key)
            seenZh.add(zh)
            hits.push({ pkg, node, zh })
            if (zh === k) break // 有完全同名的就只用它
          }
          break
        }
        pos = t.indexOf(k, pos + 1)
      }
      if (hits.length >= 4) break
    }
    cache.set(t, hits)
    return hits
  })
}

/** 把题目里可能有结构的文字拼起来：题干 + 答案 + 解析 + 名词解释原文 */
export function questionHaystack(q: {
  stem: string
  answer: unknown
  explanation?: object
  textbookQuote?: { 原文?: string }
}): string {
  const parts: string[] = [q.stem]
  const push = (v: unknown) => {
    if (typeof v === 'string') parts.push(v)
    else if (Array.isArray(v)) v.forEach(push)
    else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(push)
  }
  push(q.answer)
  if (q.textbookQuote?.原文) parts.push(q.textbookQuote.原文)
  if (q.explanation) Object.values(q.explanation as Record<string, unknown>).forEach(push)
  return parts.join('\n')
}
