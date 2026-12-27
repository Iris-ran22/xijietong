// 系解通 · 3D 人体模型注册表（S6.3 起，S6.4 扩展心脏/脑）
// 模型来自开源项目 242_lab-human-anatomy（CC BY-SA 4.0），由 tools/build-models.mjs 拆包生成。
// 修改后的模型同样以 CC BY-SA 4.0 开放，详见仓库根目录 LICENSE-3D.md。

export type LayerId = string

export interface LayerDef {
  id: LayerId
  label: string
  color: string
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
  /** 顶部切换标签用的短名 */
  tab: string
  title: string
  subtitle: string
  /** 相对 public/ 的路径 */
  file: string
  sizeText: string
  layers: LayerDef[]
  /** 把 GLB 原始节点名（英文）归到某个分层 */
  classify: (name: string) => LayerId
}

// ── 颅骨与颌面 ──
export const SKULL_LAYERS: LayerDef[] = [
  { id: 'bone', label: '颅骨与下颌骨', color: '#F1E4CC' },
  { id: 'tooth', label: '恒牙 28 颗', color: '#FFFFFF' },
  { id: 'ossicle', label: '听小骨', color: '#E4C9A0' },
  { id: 'cartilage', label: '鼻软骨', color: '#B9D6F2' },
  { id: 'sinus', label: '鼻旁窦与筛小房', color: '#F4C7C3' },
]
function classifySkull(name: string): LayerId {
  if (/incisor|canine|premolar|molar/i.test(name)) return 'tooth'
  if (/malleus|incus|stapes/i.test(name)) return 'ossicle'
  if (/cartilage/i.test(name)) return 'cartilage'
  if (/sinus of|cells of ethmoid/i.test(name)) return 'sinus'
  return 'bone'
}

// ── 心脏与大血管根部 ──
export const HEART_LAYERS: LayerDef[] = [
  { id: 'chamber', label: '心腔', color: '#F3C4C4' },
  { id: 'valve', label: '瓣膜', color: '#F7E2A8' },
  { id: 'muscle', label: '乳头肌', color: '#E7B9A6' },
  { id: 'coronary', label: '冠状血管', color: '#E98C8C' },
  { id: 'vessel', label: '大血管根部', color: '#BFD9F2' },
]
function classifyHeart(name: string): LayerId {
  if (/papillary|chordae|trabecula/i.test(name)) return 'muscle'
  if (/leaflet|valve|cusp/i.test(name)) return 'valve'
  if (/coronary|cardiac vein|circumflex|interventricular branch|vein of left ventricle/i.test(name)) return 'coronary'
  if (/aorta|aortic arch|pulmonary trunk|vena cava|brachiocephalic|pulmonary veins|ligamentum arteriosum/i.test(name)) return 'vessel'
  if (/atrium|ventricle|auricle/i.test(name)) return 'chamber'
  return 'vessel'
}

// ── 脑（端脑、间脑、脑干、小脑、脑室与脑膜）──
export const BRAIN_LAYERS: LayerDef[] = [
  { id: 'cortex', label: '大脑皮质（脑回/脑沟）', color: '#F3D6C8' },
  { id: 'white', label: '白质与基底核', color: '#D9C7E8' },
  { id: 'dien', label: '间脑', color: '#F6C9D8' },
  { id: 'stem', label: '脑干', color: '#F2E0B8' },
  { id: 'cerebellum', label: '小脑', color: '#C9E4D0' },
  { id: 'ventricle', label: '脑室与脑膜', color: '#BFD9F2' },
]
function classifyBrain(name: string): LayerId {
  if (/ventricle|aqueduct|choroid|falx|tentorium|dura|diaphragma|interventricular foramen/i.test(name)) return 'ventricle'
  if (/cerebell|vermis|nodul|floccul|tonsil|culmen|declive|folium|lingula|uvula|pyramis|lobule|semilunar|quadrangular|biventer|medullary velum|arbor vitae|peduncle.*cerebell|cerebellar peduncle/i.test(name)) return 'cerebellum'
  if (/midbrain|mesencephal|peduncle|red nucleus|collicul|interpeduncular|^pons|medulla|pyramid|olive|tegmentum|substantia nigra|crus cerebri|oblongata/i.test(name)) return 'stem'
  if (/thalam|hypothalam|geniculate|mamillary|mammillary|habenul|stria medullaris|subthalamic|posterior commissure|optic chiasm|optic tract|pineal|pituitary|hypophysis/i.test(name)) return 'dien'
  if (/callosum|white matter|caudate|lentiform|putamen|pallidus|claustrum|fornix|hippocamp|amygdal|sept|stria terminalis|commissure|endbrain/i.test(name)) return 'white'
  return 'cortex'
}

export const MODEL_PACKAGES: ModelPackage[] = [
  {
    id: 'skull',
    tab: '颅骨·颌面',
    title: '颅骨与颌面',
    subtitle: '颅骨 23 块 · 下颌骨 · 听小骨 · 恒牙 28 颗 · 鼻软骨',
    file: 'models/skull.glb',
    sizeText: '1.4 MB',
    layers: SKULL_LAYERS,
    classify: classifySkull,
  },
  {
    id: 'heart',
    tab: '心脏',
    title: '心脏与大血管根部',
    subtitle: '四腔 · 四个瓣膜 · 乳头肌 · 冠状动脉 · 升主动脉与主动脉弓 · 肺动脉干 · 上/下腔静脉',
    file: 'models/heart.glb',
    sizeText: '0.7 MB',
    layers: HEART_LAYERS,
    classify: classifyHeart,
  },
  {
    id: 'brain',
    tab: '脑',
    title: '脑',
    subtitle: '大脑皮质脑回脑沟 · 基底核 · 丘脑与下丘脑 · 脑干 · 小脑 · 脑室与脑膜',
    file: 'models/brain.glb',
    sizeText: '4.0 MB',
    layers: BRAIN_LAYERS,
    classify: classifyBrain,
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
