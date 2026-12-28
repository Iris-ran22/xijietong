// 系解通 · 3D 人体模型页（S6.3 起，S6.4 扩展心脏/脑 + 关联知识点/题目/复习计划）
// 交互：单指旋转、双指缩放/平移、点选高亮 + 结构信息卡、分层显隐、搜索定位、复位
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, Box, CalendarPlus, Eye, EyeOff, Focus, Layers, List, Maximize2, Minimize2, Move, RotateCcw, RotateCw, SquarePen } from 'lucide-react'
import { useProgress } from '@react-three/drei'
import { BottomSheet, Button, Card, Pill, TopBar, toast } from '../components/ui'
import Highlight from '../components/ui/Highlight'
import ModelViewer, { type ModelViewerHandle } from '../features/anatomy3d/ModelViewer'
import {
  MODEL_ATTRIBUTION,
  MODEL_PACKAGES,
  publicUrl,
  type LabelsFile,
  type LayerId,
  type ModelPackage,
} from '../features/anatomy3d/modelRegistry'
import { ALL_CARDS, getCard, getQuestionsByKnowledge, isDemoCard } from '../content'
import { createQuizSession } from '../features/quiz/quizService'
import { useKnowledgeState } from '../features/knowledge/useKnowledgeState'

class ViewerErrorBoundary extends Component<{ children: ReactNode; onRetry: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-3xl">🧊</p>
          <p className="text-sm font-semibold text-ink">3D 模型加载失败</p>
          <p className="text-xs leading-relaxed text-ink-2">可能是网络不稳或手机浏览器不支持 3D 显示。可以点下面重试，或换用 Chrome / Safari 再打开。</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              this.setState({ failed: false })
              this.props.onRetry()
            }}
          >
            重试
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'))
  } catch {
    return false
  }
}

/** 节点名左右的侧别（.l / .r） */
function sideOf(name: string): string {
  if (/\.l(\.\d+)?$/i.test(name)) return '左'
  if (/\.r(\.\d+)?$/i.test(name)) return '右'
  return ''
}

/** 给结构名挑一张最相关的知识点卡（先精确包含，再去掉“后尖/分叉/胸部”等后缀重试） */
function findCardForStructure(zh: string) {
  const base = zh.replace(/[（(].*?[)）]/g, '').trim()
  if (!base) return null
  const suffixes = [
    '后尖', '前尖', '隔侧尖', '前半月瓣', '左半月瓣', '右半月瓣', '左冠瓣', '右冠瓣', '无冠瓣',
    '后乳头肌', '前乳头肌', '隔侧乳头肌', '后静脉', '分叉', '胸部', '腹部', '右后侧支', '室间隔支',
  ]
  const candidates = [base]
  for (const s of suffixes) {
    if (base.endsWith(s) && base.length - s.length >= 2) candidates.push(base.slice(0, -s.length))
  }
  for (const name of candidates) {
    let bestId: string | null = null
    let bestScore = 0
    for (const card of ALL_CARDS) {
      if (isDemoCard(card)) continue
      const localText = Object.values(card.local ?? {}).join(' ')
      const mnem = card.mnemonic ? `${card.mnemonic.口诀} ${(card.mnemonic.逐句解释 ?? []).join(' ')}` : ''
      const hay = `${card.title} ${card.summary} ${card.holistic} ${card.understanding} ${mnem} ${localText}`
      let score = 0
      if (card.title.includes(name)) score = 10
      else if (hay.includes(name)) {
        const hits = hay.split(name).length - 1
        score = 3 + Math.min(hits, 4) + ((card.linkedQuestions?.length ?? 0) > 0 ? 5 : 0) // 提到次数越多、有配套题目的教材卡优先
      }
      if (score > bestScore) {
        bestScore = score
        bestId = card.id
      }
    }
    if (bestId) return getCard(bestId)
  }
  return null
}

// 加载等待时轮播口诀/知识点，转移注意力
function LoadingOverlay({ title, sizeText, progress }: { title: string; sizeText: string; progress: number }) {
  // 等待时轮播“短小知识重点”：取知识卡的逐句解释、位置/形态/临床联系等短句（不放口诀）
  const tips = useMemo(() => {
    const raw: string[] = []
    for (const c of ALL_CARDS) {
      if (isDemoCard(c)) continue
      for (const line of c.mnemonic?.逐句解释 ?? []) raw.push(line)
      for (const v of Object.values(c.local ?? {})) if (v) raw.push(v)
    }
    const clean = raw
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= 12 && s.length <= 90)
    const uniq = [...new Set(clean)].sort(() => Math.random() - 0.5).slice(0, 24)
    return uniq.map((text) => ({ text }))
  }, [])
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    if (tips.length < 2) return
    const t = setInterval(() => setIdx((i) => (i + 1) % tips.length), 15000)
    return () => clearInterval(t)
  }, [tips.length])
  const tip = tips[idx]
  const pct = Math.round(progress)
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface/85 px-5 backdrop-blur-[2px]">
      <div className="w-full max-w-[280px] text-center">
        <p className="text-sm font-bold text-ink">正在加载「{title}」…</p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div className={pct > 2 ? 'h-full rounded-full bg-primary transition-all' : 'h-full w-1/3 animate-pulse rounded-full bg-primary'} style={pct > 2 ? { width: `${pct}%` } : undefined} />
        </div>
        <p className="mt-1.5 text-[11px] text-ink-3">{pct > 2 ? `已下载 ${pct}%` : `正在下载模型（${sizeText}），网络慢时请稍等`} · 首次加载后会自动缓存</p>
      </div>
      {tip && (
        <div className="w-full max-w-[300px] rounded-2xl border border-lavender/70 bg-lavender/20 px-3.5 py-3">
          <p className="text-[11px] font-semibold text-ink-2">等待时看一条知识重点</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink">{tip.text}</p>
        </div>
      )}
    </div>
  )
}

// 每个模型包的标签文件（小、按需加载）缓存
const labelsCache = new Map<string, Promise<LabelsFile | null>>()
function loadPkgLabels(pkgId: string): Promise<LabelsFile | null> {
  let pr = labelsCache.get(pkgId)
  if (!pr) {
    pr = fetch(publicUrl(`models/labels/${pkgId}.json`))
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
    labelsCache.set(pkgId, pr)
  }
  return pr
}

export default function Anatomy3DPage() {
  const navigate = useNavigate()
  const viewerRef = useRef<ModelViewerHandle | null>(null)
  const { load: loadKnowledge, markNeedReview } = useKnowledgeState()
  const [params] = useSearchParams()
  const initPkg = useMemo<ModelPackage>(() => MODEL_PACKAGES.find((p) => p.id === params.get('pkg')) ?? MODEL_PACKAGES[0], [params])
  const initNode = params.get('node')
  const [pkgId, setPkgId] = useState(initPkg.id)
  const pkg: ModelPackage = MODEL_PACKAGES.find((p) => p.id === pkgId) ?? MODEL_PACKAGES[0]
  const [labels, setLabels] = useState<LabelsFile | null>(null)
  const [labelsFailed, setLabelsFailed] = useState(false)
  const [selected, setSelected] = useState<string | null>(initNode || null)
  const [isolate, setIsolate] = useState(params.get('isolate') === '1')
  const [ghost, setGhost] = useState(false)
  // 双击隐藏的结构（局部删除）；可从「已隐藏」面板单独显现或全部显现
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [hiddenSheetOpen, setHiddenSheetOpen] = useState(false)
  // 电脑端左键拖动方式：旋转 / 平移（上下左右移动模型）
  const [dragMode, setDragMode] = useState<'rotate' | 'pan'>('rotate')
  // 穿透点击：打开后同一位置连续点击，依次选到被外层挡住的内层结构
  const [clickThrough, setClickThrough] = useState(false)
  const lastTapRef = useRef<{ name: string; t: number } | null>(null)
  const [visible, setVisible] = useState<Set<LayerId>>(() => new Set(initPkg.layers.map((l) => l.id)))
  const [listOpen, setListOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [viewerKey, setViewerKey] = useState(0)
  const [webgl] = useState(supportsWebGL)
  const { active, progress } = useProgress()

  // 3D 画布全屏：优先用浏览器原生全屏（安卓 Chrome 等），不支持时（如 iPhone Safari）用网页内全屏兜底
  const cardRef = useRef<HTMLDivElement | null>(null)
  const [nativeFs, setNativeFs] = useState(false)
  const [pseudoFs, setPseudoFs] = useState(false)
  const isFs = nativeFs || pseudoFs
  useEffect(() => {
    const onFsChange = () => setNativeFs(!!document.fullscreenElement && document.fullscreenElement === cardRef.current)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])
  useEffect(() => {
    if (!pseudoFs) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPseudoFs(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [pseudoFs])
  const toggleFullscreen = async () => {
    const el = cardRef.current
    if (!el) return
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        /* ignore */
      }
      return
    }
    if (pseudoFs) {
      setPseudoFs(false)
      return
    }
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen()
        return
      } catch {
        /* 某些手机浏览器不允许，走网页内全屏兜底 */
      }
    }
    setPseudoFs(true)
  }

  // URL 参数变化（如从题目解析点「去完整 3D 页」进来）：切到对应包并单独显示该结构
  const paramKey = params.toString()
  const lastParamRef = useRef(paramKey)
  useEffect(() => {
    if (lastParamRef.current === paramKey) return
    lastParamRef.current = paramKey
    const pk = MODEL_PACKAGES.find((p) => p.id === params.get('pkg'))
    const nd = params.get('node')
    if (pk) {
      setPkgId(pk.id)
      setVisible(new Set(pk.layers.map((l) => l.id)))
      setQuery('')
      setListOpen(false)
    }
    setHidden(new Set())
    setHiddenSheetOpen(false)
    if (nd) {
      setSelected(nd)
      setIsolate(params.get('isolate') === '1')
      setGhost(false)
    }
  }, [paramKey, params])

  useEffect(() => {
    loadKnowledge()
  }, [loadKnowledge])

  useEffect(() => {
    let alive = true
    setLabels(null)
    setLabelsFailed(false)
    loadPkgLabels(pkg.id).then((l) => {
      if (!alive) return
      if (l) setLabels(l)
      else setLabelsFailed(true)
    })
    return () => {
      alive = false
    }
  }, [pkg.id])

  const switchPackage = useCallback((id: string) => {
    const next = MODEL_PACKAGES.find((p) => p.id === id)
    if (!next) return
    setPkgId(id)
    setSelected(null)
    setIsolate(false)
    setGhost(false)
    setHidden(new Set())
    setHiddenSheetOpen(false)
    setQuery('')
    setListOpen(false)
    setVisible(new Set(next.layers.map((l) => l.id)))
  }, [])

  const toggleLayer = useCallback((id: LayerId) => {
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const labelOf = useCallback(
    (name: string) => {
      const info = labels?.nodes?.[name]
      const sd = sideOf(name)
      return info ? `${info.zh}${sd ? `（${sd}）` : ''}` : name
    },
    [labels],
  )

  const hideStructure = useCallback(
    (name: string) => {
      lastTapRef.current = null
      let already = false
      setHidden((prev) => {
        if (prev.has(name)) {
          already = true
          return prev
        }
        const next = new Set(prev)
        next.add(name)
        return next
      })
      setSelected(null)
      setIsolate(false)
      setGhost(false)
      if (!already) toast(`已隐藏「${labelOf(name)}」，点「已隐藏」可恢复`, 'default')
    },
    [labelOf],
  )

  const handleSelect = useCallback(
    (name: string | null, meta?: { depth: number; total: number }) => {
      if (!name) {
        lastTapRef.current = null
        setSelected(null)
        setIsolate(false)
        setGhost(false)
        return
      }
      const now = Date.now()
      if (clickThrough) {
        // 穿透模式下：连续点击逐层选里面结构；此时双击不触发隐藏，避免冲突
        lastTapRef.current = null
        setSelected(name)
        if (meta && meta.total > 1 && meta.depth > 0) {
          toast(`已选到里层：${labelOf(name)}（第 ${meta.depth + 1}/${meta.total} 层，再点同一处继续往里选）`, 'default')
        }
        return
      }
      const last = lastTapRef.current
      if (last && last.name === name && now - last.t < 650) {
        // 双击同一个结构：把它隐藏（局部删除）
        hideStructure(name)
        return
      }
      lastTapRef.current = { name, t: now }
      setSelected(name)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [labelOf, hideStructure, clickThrough],
  )

  const pickFromList = (name: string) => {
    // 从列表选结构 = 直接单独显示它（深层结构也能看清）
    setSelected(name)
    setIsolate(true)
    setGhost(false)
    setListOpen(false)
  }

  const aliases = useMemo<Record<string, string>>(() => labels?.aliases ?? {}, [labels])

  // 结构列表（只取当前模型包的节点，按分层顺序、再按中文名排序）
  const allNodes = useMemo(() => {
    if (!labels) return []
    const order = new Map(pkg.layers.map((l, i) => [l.id, i]))
    const names = Object.keys(labels.nodes)
    return names
      .filter((name) => labels.nodes[name])
      .map((name) => ({ name, info: labels.nodes[name], layer: pkg.classify(name), side: sideOf(name) }))
      .sort((a, b) => (order.get(a.layer)! - order.get(b.layer)!) || a.info.zh.localeCompare(b.info.zh, 'zh-Hans-CN'))
  }, [labels, pkg])

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return allNodes
    return allNodes.filter(
      (n) =>
        n.info.zh.toLowerCase().includes(q) ||
        n.info.en.toLowerCase().includes(q) ||
        n.info.la.toLowerCase().includes(q),
    )
  }, [allNodes, query])

  const selectedInfo = selected ? labels?.nodes[selected] : undefined
  const selectedLayer = selected ? pkg.layers.find((l) => l.id === pkg.classify(selected)) : undefined
  const selectedSide = selected ? sideOf(selected) : ''
  const selectedTitle = selectedInfo ? `${selectedInfo.zh}${selectedSide ? `（${selectedSide}）` : ''}` : ''
  const linkedCard = useMemo(() => (selectedInfo ? findCardForStructure(selectedInfo.zh) : null), [selectedInfo])
  const linkedQuestions = useMemo(() => (linkedCard ? getQuestionsByKnowledge(linkedCard.id) : []), [linkedCard])

  const visibleCount = allNodes.filter((n) => visible.has(n.layer)).length
  const layerCounts = useMemo(() => {
    const m = new Map<LayerId, number>()
    for (const n of allNodes) m.set(n.layer, (m.get(n.layer) ?? 0) + 1)
    return m
  }, [allNodes])

  const startLinkedQuiz = async () => {
    if (!linkedCard || linkedQuestions.length === 0) return
    const s = await createQuizSession({
      mode: 'knowledge',
      title: `3D · ${selectedTitle} 相关练习`,
      questions: linkedQuestions,
    })
    navigate(`/quiz/session/${s.id}`)
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] lg:max-w-6xl px-4 pb-10">
      <TopBar title="3D 人体模型" right={<Pill tone="lavender">Beta</Pill>} />

      {/* 模型包切换（15 个包，左右滑动） */}
      <div className="mb-3 -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0" role="tablist" aria-label="选择 3D 模型">
        {MODEL_PACKAGES.map((p) => {
          const on = p.id === pkg.id
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => switchPackage(p.id)}
              className={`h-11 shrink-0 rounded-full px-3.5 text-[13px] font-bold whitespace-nowrap transition-colors ${
                on ? 'bg-primary text-white shadow-[var(--shadow-card)]' : 'bg-surface text-ink-2 shadow-[var(--shadow-card)] active:bg-line/60'
              }`}
            >
              {p.tab}
            </button>
          )
        })}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6">
        <div className="min-w-0">
      {/* 3D 画布卡片（右下角按钮可全屏） */}
      <div
        ref={cardRef}
        className={
          isFs
            ? 'fixed inset-0 z-[70] flex flex-col overflow-hidden bg-gradient-to-br from-lavender/35 via-sky/25 to-mint/30'
            : 'relative mb-3 overflow-hidden rounded-[24px] border border-line bg-gradient-to-br from-lavender/35 via-sky/25 to-mint/30 shadow-[var(--shadow-card)]'
        }
      >
        <div className={isFs ? 'h-auto min-h-0 w-full flex-1' : 'h-[46dvh] min-h-[300px] max-h-[500px] w-full lg:h-[62vh] lg:max-h-[760px]'}>
          {!webgl ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <p className="text-3xl">🧊</p>
              <p className="text-sm font-semibold text-ink">当前浏览器不支持 3D 显示</p>
              <p className="text-xs leading-relaxed text-ink-2">请用手机自带浏览器（Safari / Chrome）打开，或更新浏览器后再试；其他功能不受影响。</p>
            </div>
          ) : (
            <ViewerErrorBoundary onRetry={() => setViewerKey((k) => k + 1)}>
              <ModelViewer
                key={`${pkg.id}-${viewerKey}`}
                ref={viewerRef}
                url={publicUrl(pkg.file)}
                aliases={aliases}
                layers={pkg.layers}
                classify={pkg.classify}
                visible={visible}
                hidden={hidden}
                panMode={dragMode === 'pan'}
                isolate={isolate}
                ghost={ghost}
                selected={selected}
                onSelect={handleSelect}
                clickThrough={clickThrough}
                onDoubleClickMesh={clickThrough ? undefined : hideStructure}
              />
            </ViewerErrorBoundary>
          )}
        </div>

        {/* 加载进度 + 口诀轮播 */}
        {active && webgl && <LoadingOverlay title={pkg.title} sizeText={pkg.sizeText} progress={progress} />}

        {/* 操作提示 + 复位按钮 */}
        {webgl && (
          <>
            <p className="pointer-events-none absolute top-2.5 left-3 max-w-[calc(100%-4rem)] rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-medium text-ink-2 backdrop-blur">
              <span className="lg:hidden">单指旋转 · 双指缩放/平移 · 点选结构 · 双击隐藏 · 开「穿透」可选里层结构</span>
              <span className="hidden lg:inline">左键拖动旋转 · 切「平移」可上下左右移动 · 滚轮缩放 · 双击隐藏 · 开「穿透」后同一位置连续点击可选里层结构</span>
            </p>
            {/* 电脑端：左键拖动 旋转 / 平移 切换 */}
            <div className={`absolute left-3 z-10 hidden overflow-hidden rounded-full border border-line bg-surface/90 shadow-[var(--shadow-card)] backdrop-blur lg:flex ${isFs && selected ? 'bottom-16' : 'bottom-3'}`}>
              <button
                type="button"
                aria-pressed={dragMode === 'rotate'}
                onClick={() => setDragMode('rotate')}
                className={`flex h-11 items-center gap-1 px-3.5 text-xs font-semibold transition-colors ${dragMode === 'rotate' ? 'bg-primary text-white' : 'text-ink-2 hover:bg-bg'}`}
              >
                <RotateCw size={15} /> 旋转
              </button>
              <button
                type="button"
                aria-pressed={dragMode === 'pan'}
                onClick={() => setDragMode('pan')}
                className={`flex h-11 items-center gap-1 px-3.5 text-xs font-semibold transition-colors ${dragMode === 'pan' ? 'bg-primary text-white' : 'text-ink-2 hover:bg-bg'}`}
              >
                <Move size={15} /> 平移
              </button>
              <button
                type="button"
                aria-pressed={clickThrough}
                title="打开后：同一位置连续点击，依次选到被外层挡住的内层结构"
                onClick={() => setClickThrough((v) => !v)}
                className={`flex h-11 items-center gap-1 px-3.5 text-xs font-semibold transition-colors ${clickThrough ? 'bg-lavender text-ink' : 'text-ink-2 hover:bg-bg'}`}
              >
                <Layers size={15} /> 穿透
              </button>
            </div>
            {/* 手机端：穿透切换（打开后同一位置连续点击可选里层结构） */}
            <button
              type="button"
              aria-pressed={clickThrough}
              aria-label="穿透点击：连续点击可选里层结构"
              onClick={() => setClickThrough((v) => !v)}
              className={`absolute left-3 z-10 flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-[var(--shadow-card)] backdrop-blur transition-colors lg:hidden ${
                isFs && selected ? 'bottom-16' : 'bottom-3'
              } ${clickThrough ? 'border-transparent bg-lavender text-ink' : 'border-line bg-surface/90 text-ink-2'}`}
            >
              <Layers size={15} /> 穿透
            </button>
            <button
              type="button"
              aria-label="复位视角"
              onClick={() => viewerRef.current?.resetView()}
              className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[var(--shadow-card)] active:scale-95"
            >
              <RotateCcw size={19} />
            </button>
            <button
              type="button"
              aria-label={isFs ? '退出全屏' : '全屏看 3D'}
              onClick={() => void toggleFullscreen()}
              className="absolute right-3 bottom-3 z-10 flex size-11 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[var(--shadow-card)] backdrop-blur active:scale-95"
            >
              {isFs ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
            </button>
            {isFs && selected && (
              <p className="pointer-events-none absolute bottom-3 left-3 max-w-[calc(100%-6rem)] truncate rounded-full bg-surface/90 px-3 py-2 text-xs font-semibold text-ink shadow-[var(--shadow-card)] backdrop-blur">
                {selectedTitle || '加载中…'}
              </p>
            )}
          </>
        )}
      </div>

      {/* 分层显隐 */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {pkg.layers.map((l) => {
          const on = visible.has(l.id)
          return (
            <button
              key={l.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggleLayer(l.id)}
              className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                on ? 'border-transparent bg-primary-soft text-primary' : 'border-line bg-surface text-ink-3'
              }`}
            >
              <span className="size-3 rounded-full border border-ink/15" style={{ background: on ? l.color : 'transparent' }} />
              {l.label}
              <span className="text-[11px] font-medium opacity-70">{layerCounts.get(l.id) ?? 0}</span>
            </button>
          )
        })}
        {hidden.size > 0 && (
          <button
            type="button"
            onClick={() => setHiddenSheetOpen(true)}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-transparent bg-cream/80 px-3.5 text-[13px] font-semibold text-ink transition-colors active:scale-95"
          >
            <EyeOff size={15} /> 已隐藏 {hidden.size} 个 · 点此恢复
          </button>
        )}
      </div>

      {/* 选中结构信息卡 / 操作提示 */}
      {selected ? (
        <Card className="mb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg leading-snug font-bold text-ink">{selectedTitle || '加载中…'}</h2>
              {selectedInfo && (
                <p className="mt-0.5 text-xs break-words text-ink-2">
                  {selectedInfo.en}
                  {selectedInfo.la ? ` · ${selectedInfo.la}` : ''}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="取消选中"
              onClick={() => setSelected(null)}
              className="shrink-0 rounded-full bg-bg px-3 py-1.5 text-xs font-semibold text-ink-2 active:bg-line/60"
            >
              取消
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {selectedLayer && <Pill tone="lavender">{selectedLayer.label}</Pill>}
            {selectedInfo?.sys && <Pill tone="neutral">{selectedInfo.sys}</Pill>}
            {linkedCard && <Pill tone="mint">关联知识卡：{linkedCard.title}</Pill>}
          </div>
          {selected && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={isolate}
                onClick={() => {
                  setIsolate((v) => !v)
                  setGhost(false)
                }}
                className={`flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                  isolate ? 'border-transparent bg-primary text-white' : 'border-line bg-bg text-ink-2'
                }`}
              >
                <Focus size={15} /> {isolate ? '恢复全部结构' : '只看这个结构'}
              </button>
              <button
                type="button"
                aria-pressed={ghost && !isolate}
                disabled={isolate}
                onClick={() => setGhost((v) => !v)}
                className={`flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-40 ${
                  ghost && !isolate ? 'border-transparent bg-lavender/80 text-ink' : 'border-line bg-bg text-ink-2'
                }`}
              >
                <EyeOff size={15} /> {ghost && !isolate ? '关闭半透明' : '其余半透明'}
              </button>
              <button
                type="button"
                onClick={() => hideStructure(selected)}
                className="flex h-11 items-center gap-1.5 rounded-full border border-line bg-bg px-3.5 text-[13px] font-semibold text-ink-2 transition-colors active:scale-95"
              >
                <EyeOff size={15} /> 隐藏它
              </button>
            </div>
          )}
          {selectedInfo ? (
            <>
              {selectedInfo.intro && (
                <p className="mt-3 text-[14px] leading-relaxed text-ink">
                  <span className="font-semibold text-ink-2">位置与形态：</span>
                  {selectedInfo.intro}
                </p>
              )}
              {selectedInfo.func && (
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink">
                  <span className="font-semibold text-ink-2">功能与临床：</span>
                  {selectedInfo.func}
                </p>
              )}

              {/* 3D ↔ 知识 ↔ 刷题 ↔ 复习计划 联动 */}
              {linkedCard ? (
                <div className="mt-3 grid gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="md" variant="secondary" className="px-3 text-sm" onClick={() => navigate(`/knowledge/card/${linkedCard.id}`)}>
                      <BookOpen size={16} /> 看知识点卡
                    </Button>
                    <Button
                      size="md"
                      variant="secondary"
                      className="px-3 text-sm"
                      disabled={linkedQuestions.length === 0}
                      onClick={startLinkedQuiz}
                    >
                      <SquarePen size={16} /> 练相关题{linkedQuestions.length ? `（${linkedQuestions.length}）` : ''}
                    </Button>
                  </div>
                  <Button
                    size="md"
                    className="px-3 text-sm"
                    onClick={async () => {
                      await markNeedReview(linkedCard.id)
                      toast('已加入复习计划，明天提醒你复习')
                    }}
                  >
                    <CalendarPlus size={16} /> 加入复习计划
                  </Button>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-bg px-3 py-2 text-xs leading-relaxed text-ink-2">
                  这个结构暂未单独成知识点卡，可在「知识」页搜索「{selectedInfo.zh}」查看相关内容。
                </p>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-ink-3">结构说明整理自开源图谱资料（参考人卫《系统解剖学》第 9 版），以第 10 版教材和老师讲授为准。</p>
            </>
          ) : (
            <p className="mt-3 text-xs text-ink-3">{labelsFailed ? '结构说明没能加载（不影响看模型）' : '正在读取结构说明…'}</p>
          )}
        </Card>
      ) : (
        <Card className="mb-3">
          <div className="flex items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lavender/50 text-ink">
              <Box size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {pkg.title} · {visibleCount} 个可点选结构（包内共 {allNodes.length} 个）
              </p>
              <p className="text-xs leading-relaxed text-ink-2">{pkg.subtitle}</p>
            </div>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-2">
            点一下画面里的结构，或在「结构列表」里搜索名称（列表选中会自动只显示它，里面藏着的深层结构也看得清）；被外层挡住的内层结构可以打开左下角「穿透」后在同一位置连续点击逐层选，也能在列表里直接搜；选中后可「只看这个结构」「其余半透明」「隐藏它」，还能一键跳到知识点卡、练相关题、加入复习计划。
          </p>
        </Card>
      )}

      {/* 底部操作按钮 */}
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="secondary" onClick={() => setListOpen(true)}>
          <List size={18} /> 结构列表
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setVisible(new Set(pkg.layers.map((l) => l.id)))
            setSelected(null)
            setIsolate(false)
            setGhost(false)
            setHidden(new Set())
            viewerRef.current?.resetView()
          }}
        >
          <RotateCcw size={18} /> 复位 · 全显示
        </Button>
      </div>

        </div>
        <div className="min-w-0 lg:sticky lg:top-4">
      <div className="mb-3 hidden rounded-2xl bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-ink-2 lg:block">
        <p className="mb-1 font-semibold text-ink">操作小贴士</p>
        <p>手机：单指旋转 · 双指缩放/平移 · 点选结构看信息卡</p>
        <p className="mt-1">电脑：左键拖动旋转；点画布左下角「平移」后左键拖动可上下左右移动模型（或直接右键拖动平移）；滚轮缩放；双击隐藏结构。</p>
        <p className="mt-1">看被挡住的内层结构：打开「穿透」，在同一个位置连续点击就会由外到里逐层选中（如 鼻骨 → 鼻中隔 → 犁骨）；穿透模式下双击不隐藏，关掉穿透即可恢复双击隐藏。</p>
        <p className="mt-1">右下角按钮可全屏；「结构列表」里搜索并点选会自动单独显示该结构、镜头自动对准；选中后可切换「只看这个结构」「其余半透明」。</p>
        <p className="mt-1">双击某个结构可把它隐藏；隐藏后层开关旁会出现「已隐藏 N 个 · 点此恢复」，可单独显现或全部显现。</p>
        <p className="mt-1">共 15 个模型包、2366 个可点选结构；结构说明参考人卫《系统解剖学》第 9 版及公开资料，以第 10 版教材和老师讲授为准。</p>
      </div>
      {/* 署名（CC BY-SA 4.0 要求） */}
      <footer className="mt-5 rounded-2xl bg-surface/70 px-3.5 py-3 text-[11px] leading-relaxed text-ink-3">
        <p className="mb-1 font-semibold text-ink-2">3D 模型来源（CC BY-SA 4.0，按许可署名）</p>
        {MODEL_ATTRIBUTION.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <p className="mt-1">结构中文名出自全国科学技术名词审定委员会《人体解剖学名词》第二版；模型经裁剪与重新压缩，同样以 CC BY-SA 4.0 开放。</p>
      </footer>
        </div>
      </div>

      {/* 结构列表弹层 */}
      <BottomSheet open={listOpen} onClose={() => setListOpen(false)} title={`结构列表 · ${pkg.title}（${allNodes.length}）`}>
        <div className="mb-3 flex h-11 items-center gap-2 rounded-full bg-bg px-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索中文名 / 英文名 / 拉丁名（如：下颌骨、mandible）"
            aria-label="搜索结构"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
          />
          {query && (
            <button type="button" aria-label="清空搜索" onClick={() => setQuery('')} className="text-xs font-semibold text-ink-3">
              清空
            </button>
          )}
        </div>
        {filteredNodes.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-3">没有找到相关结构</p>
        ) : (
          <ul className="grid gap-1.5">
            {filteredNodes.map((n) => {
              const layer = pkg.layers.find((l) => l.id === n.layer)
              return (
                <li key={n.name}>
                  <button
                    type="button"
                    onClick={() => pickFromList(n.name)}
                    className={`flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-colors active:bg-line/50 ${
                      selected === n.name ? 'bg-cream/70' : 'bg-bg/60'
                    }`}
                  >
                    <span className="size-3 shrink-0 rounded-full border border-ink/15" style={{ background: layer?.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-ink">
                        <Highlight text={n.info.zh + (n.side ? `（${n.side}）` : '')} query={query} />
                      </span>
                      <span className="block truncate text-xs text-ink-3">
                        <Highlight text={n.info.en} query={query} />
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-ink-3">{layer?.label.split('（')[0]}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </BottomSheet>

      {/* 已隐藏结构：单独显现 / 全部显现 */}
      <BottomSheet
        open={hiddenSheetOpen}
        onClose={() => setHiddenSheetOpen(false)}
        title={`已隐藏的结构（${hidden.size}）`}
        footer={
          hidden.size > 0 ? (
            <Button
              block
              onClick={() => {
                setHidden(new Set())
                setHiddenSheetOpen(false)
                toast('已全部显现')
              }}
            >
              <Eye size={17} /> 全部显现（{hidden.size} 个）
            </Button>
          ) : undefined
        }
      >
        {hidden.size === 0 ? (
          <p className="py-6 text-center text-sm text-ink-3">没有隐藏的结构</p>
        ) : (
          <>
            <p className="mb-2 text-xs leading-relaxed text-ink-3">这些结构被双击隐藏了；点右边「显现」可以让它回到模型里。</p>
            <ul className="grid gap-2">
              {[...hidden].map((name) => (
                <li key={name} className="flex items-center gap-2 rounded-2xl bg-bg px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{labelOf(name)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHidden((prev) => {
                        const next = new Set(prev)
                        next.delete(name)
                        return next
                      })
                    }}
                    className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-primary-soft px-3.5 text-xs font-semibold text-primary active:scale-95"
                  >
                    <Eye size={14} /> 显现
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </BottomSheet>

      <p className="mt-4 text-center text-xs leading-relaxed text-ink-3">
        已上线 15 个模型包（2366 个可点选结构）：骨骼 · 肌肉 · 内脏 · 心血管 · 神经 · 眼耳 ·{' '}
        <button type="button" className="font-semibold text-primary underline-offset-2 active:underline" onClick={() => navigate('/about')}>
          查看完整来源与许可
        </button>
      </p>
    </div>
  )
}
