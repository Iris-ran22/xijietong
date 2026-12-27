// 系解通 · 题目解析里 3D 小模型的重型部分（three.js）——按需动态加载，点击「展开」才下载
import ModelViewer from './ModelViewer'
import { MODEL_PACKAGES, publicUrl } from './modelRegistry'

interface Props {
  pkgId: string
  node: string
  aliases: Record<string, string>
}

export default function Question3DViewer({ pkgId, node, aliases }: Props) {
  const pkg = MODEL_PACKAGES.find((p) => p.id === pkgId)
  if (!pkg) return <div className="flex h-full items-center justify-center text-xs text-ink-2">这个结构暂时没有 3D 模型</div>
  return (
    <ModelViewer
      url={publicUrl(pkg.file)}
      aliases={aliases}
      layers={pkg.layers}
      classify={pkg.classify}
      visible={new Set(pkg.layers.map((l) => l.id))}
      selected={node}
      isolate
      onSelect={() => {}}
    />
  )
}
