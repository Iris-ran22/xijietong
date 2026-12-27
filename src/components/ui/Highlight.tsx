import type { ReactNode } from 'react'

/** 把文字中与搜索词匹配的部分标红加粗，方便一眼找到 */
export default function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim()
  if (!q) return <>{text}</>
  const lower = text.toLowerCase()
  const lq = q.toLowerCase()
  const out: ReactNode[] = []
  let from = 0
  let key = 0
  while (from <= text.length) {
    const idx = lower.indexOf(lq, from)
    if (idx < 0) {
      out.push(text.slice(from))
      break
    }
    if (idx > from) out.push(text.slice(from, idx))
    out.push(
      <mark key={key++} style={{ backgroundColor: 'transparent', color: '#D64545', fontWeight: 700 }}>
        {text.slice(idx, idx + q.length)}
      </mark>,
    )
    from = idx + q.length
  }
  return <>{out}</>
}
