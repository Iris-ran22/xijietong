import type { Question } from '../../content/types'
import Highlight from './Highlight'

/** 是否为可展示的课本原文（排除旧占位文字） */
export function hasTextbookQuote(q: Pick<Question, 'textbookQuote'>): boolean {
  const text = q.textbookQuote?.原文?.trim() ?? ''
  if (!text) return false
  if (text.startsWith('（')) return false
  if (text.includes('依据见解析') || text.includes('通行表述')) return false
  return true
}

/** 解析里的「课本原文」块：显示人卫10版原文摘录与出处 */
export default function TextbookQuote({
  q,
  query = '',
  className = '',
}: {
  q: Pick<Question, 'textbookQuote'>
  /** 搜索关键词（背题模式搜索时标红） */
  query?: string
  className?: string
}) {
  if (!hasTextbookQuote(q)) return null
  const quote = q.textbookQuote!
  return (
    <div className={`rounded-2xl bg-cream/50 p-3.5 ${className}`}>
      <p className="mb-1 text-xs font-semibold text-warning">
        课本原文{quote.出处 ? ` · ${quote.出处}` : ''}
      </p>
      <p className="text-[14px] leading-relaxed whitespace-pre-line text-ink">
        <Highlight text={quote.原文} query={query} />
      </p>
    </div>
  )
}
