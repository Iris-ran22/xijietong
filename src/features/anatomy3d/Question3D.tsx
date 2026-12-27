// 系解通 · 题目解析里的 3D 结构（S6.7）
// 在 ReviewCard 的解析下方出现：自动识别题目里提到的结构 → 点开渲染只含该结构的 3D 小模型 → 可去完整 3D 页
import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Maximize2 } from 'lucide-react'
import { create } from 'zustand'
import { MODEL_PACKAGES, publicUrl, type LabelsFile } from './modelRegistry'
import { matchStructures, questionHaystack, type StructureHit } from './structureMatch'
import type { Question } from '../../content/types'

// three.js 较重：点「展开」时才下载这部分代码
const Question3DViewer = lazy(() => import('./Question3DViewer'))

// 同时只展开一张卡的 3D 小模型（一个页面多个 WebGL 画布很吃手机性能）
const useMiniStore = create<{ openKey: string | null; setOpen: (k: string | null) => void }>((set) => ({
  openKey: null,
  setOpen: (k) => set({ openKey: k }),
}))

const labelsCache = new Map<string, Promise<LabelsFile | null>>()
function loadPkgLabels(pkgId: string): Promise<LabelsFile | null> {
  let p = labelsCache.get(pkgId)
  if (!p) {
    p = fetch(publicUrl(`models/labels/${pkgId}.json`))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
    labelsCache.set(pkgId, p)
  }
  return p
}

export default function Question3D({ q }: { q: Question }) {
  const navigate = useNavigate()
  const [hits, setHits] = useState<StructureHit[]>([])
  const [idx, setIdx] = useState(0)
  const [labels, setLabels] = useState<LabelsFile | null>(null)
  // 名词解释：默认同时显示“所在部位（半透明）+ 它本身（高亮）”；其他题型默认单独显示，都可切换
  const [ghostMode, setGhostMode] = useState(q.type === 'term')
  const openKey = useMiniStore((s) => s.openKey)
  const setOpen = useMiniStore((s) => s.setOpen)
  const key = `q-3d-${q.id}`
  const open = openKey === key

  // 识别题目文字里提到的结构（题干 + 答案 + 解析 + 教材原文）
  useEffect(() => {
    let alive = true
    matchStructures(questionHaystack(q)).then((h) => {
      if (alive) {
        setHits(h)
        setIdx(0)
      }
    })
    return () => {
      alive = false
    }
  }, [q])

  const hit = hits[Math.min(idx, hits.length - 1)]
  const pkg = hit ? MODEL_PACKAGES.find((p) => p.id === hit.pkg) : undefined

  useEffect(() => {
    if (!open || !hit) return
    let alive = true
    setLabels(null)
    loadPkgLabels(hit.pkg).then((l) => {
      if (alive) setLabels(l)
    })
    return () => {
      alive = false
    }
  }, [open, hit?.pkg])

  if (hits.length === 0) return null

  return (
    <div className="mt-3 rounded-2xl border border-lavender/70 bg-lavender/15 p-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(open ? null : key)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-lavender/60 text-ink">
            <Box size={16} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-ink">{open ? '3D 结构' : '在解析里看 3D 结构'}</span>
            <span className="block truncate text-xs text-ink-2">{hits.map((h) => h.zh).join('、')}</span>
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-primary">{open ? '收起' : '展开'}</span>
      </button>

      {open && hit && pkg && (
        <div className="mt-2.5">
          {hits.length > 1 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {hits.map((h, i) => (
                <button
                  key={`${h.pkg}-${h.node}`}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${
                    i === idx ? 'border-transparent bg-primary text-white' : 'border-line bg-surface text-ink-2'
                  }`}
                >
                  {h.zh}
                </button>
              ))}
            </div>
          )}
          <div className="h-[200px] overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-lavender/30 via-sky/20 to-mint/25">
            {labels && labels.nodes[hit.node] ? (
              <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-ink-2">正在加载 3D 查看器…</div>}>
                <Question3DViewer pkgId={pkg.id} node={hit.node} aliases={labels.aliases} ghost={ghostMode} />
              </Suspense>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-ink-2">
                {labels ? '这个结构暂时没有 3D 模型' : '正在加载 3D 模型…'}
              </div>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <div className="flex shrink-0 overflow-hidden rounded-full border border-line bg-surface text-[11px] font-semibold">
              <button type="button" onClick={() => setGhostMode(true)} className={`h-9 px-2.5 ${ghostMode ? 'bg-lavender/80 text-ink' : 'text-ink-3'}`}>含所在部位</button>
              <button type="button" onClick={() => setGhostMode(false)} className={`h-9 px-2.5 ${!ghostMode ? 'bg-primary-soft text-primary' : 'text-ink-3'}`}>只看它</button>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-ink-3">
              {ghostMode ? `高亮「${hit.zh}」，其余结构半透明（看它在整体中的位置）` : `单指旋转 · 双指缩放 · 已单独显示「${hit.zh}」`}
            </p>
            <button
              type="button"
              onClick={() => navigate(`/anatomy3d?pkg=${pkg.id}&node=${encodeURIComponent(hit.node)}`)}
              className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-surface px-3 text-xs font-semibold text-primary shadow-[var(--shadow-card)] active:scale-95"
            >
              <Maximize2 size={13} /> 去完整 3D 页
            </button>
          </div>
        </div>
      )}
      {open && (
        <p className="mt-2 text-[11px] leading-relaxed text-ink-3">3D 模型来自开源图谱（CC BY-SA 4.0）；结构说明以人卫第 10 版教材和老师讲授为准。</p>
      )}
    </div>
  )
}
