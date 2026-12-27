// 系解通 · 3D 人体模型注册表（S6.3）
// 模型来自开源项目 242_lab-human-anatomy（CC BY-SA 4.0），由 tools/build-models.mjs 拆包生成。
// 修改后的模型同样以 CC BY-SA 4.0 开放，详见仓库根目录 LICENSE-3D.md。

export type LayerId = 'bone' | 'tooth' | 'ossicle' | 'cartilage' | 'sinus'

export interface LayerDef {
  id: LayerId
  label: string
  color: string
}

/** 颅骨包的 5 个可显隐分层（按节点英文名归类） */
export const SKULL_LAYERS: LayerDef[] = [
  { id: 'bone', label: '颅骨与下颌骨', color: '#F1E4CC' },
  { id: 'tooth', label: '恒牙 28 颗', color: '#FFFFFF' },
  { id: 'ossicle', label: '听小骨', color: '#E4C9A0' },
  { id: 'cartilage', label: '鼻软骨', color: '#B9D6F2' },
  { id: 'sinus', label: '鼻旁窦与筛小房', color: '#F4C7C3' },
]

export function layerOfNode(name: string): LayerId {
  if (/incisor|canine|premolar|molar/i.test(name)) return 'tooth'
  if (/malleus|incus|stapes/i.test(name)) return 'ossicle'
  if (/cartilage/i.test(name)) return 'cartilage'
  if (/sinus of|cells of ethmoid/i.test(name)) return 'sinus'
  return 'bone'
}

export interface AnatomyLabel {
  zh: string
  en: string
  la: string
  sys: string
  intro: string
  func: string
  wd: string
}

export interface LabelsFile {
  _meta: { source: string; commit: string; builtAt: string; note: string }
  nodes: Record<string, AnatomyLabel>
  packages: Record<string, { count: number; aliases: Record<string, string>; nodes?: string[] }>
}

export interface ModelPackage {
  id: string
  /** anatomy-labels.json 里对应的上游包名（按源 GLB 文件名，如骷髅包取自 skeleton.glb） */
  pkgKey: string
  title: string
  subtitle: string
  /** 相对 public/ 的路径 */
  file: string
  sizeText: string
  layers: LayerDef[]
}

export const MODEL_PACKAGES: ModelPackage[] = [
  {
    id: 'skull',
    pkgKey: 'skeleton',
    title: '颅骨与颌面',
    subtitle: '颅骨 23 块 · 下颌骨 · 听小骨 · 恒牙 28 颗 · 鼻软骨',
    file: 'models/skull.glb',
    sizeText: '1.4 MB',
    layers: SKULL_LAYERS,
  },
]

/** 模型页与「关于」页必须显示的署名（CC BY-SA 4.0） */
export const MODEL_ATTRIBUTION = [
  '242_lab-human-anatomy（Z-Anatomy 中文重制版，Liyucheng1997）— CC BY-SA 4.0',
  'Z-Anatomy – The libre 3D atlas of anatomy – CC BY-SA 4.0',
  'BodyParts3D – The Database Center for Life Science – CC BY-SA 2.1 Japan',
]

/** public/ 资源的运行时地址（兼容 GitHub Pages 子路径，base './'） */
export function publicUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`
}
