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
  _meta: { source: string; commit: string; note?: string }
  count: number
  aliases: Record<string, string>
  nodes: Record<string, AnatomyLabel>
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
  { id: 'bone', label: '颅骨与下颌骨', color: '#C5A26B' },
  { id: 'tooth', label: '恒牙 28 颗', color: '#E9E1CD' },
  { id: 'ossicle', label: '听小骨', color: '#8A5A3C' },
  { id: 'cartilage', label: '鼻软骨', color: '#5787C2' },
  { id: 'sinus', label: '鼻旁窦与筛小房', color: '#C25A5A' },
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
  { id: 'chamber', label: '心腔', color: '#C76A6A' },
  { id: 'valve', label: '瓣膜', color: '#DDBB52' },
  { id: 'muscle', label: '乳头肌', color: '#8E3B3B' },
  { id: 'coronary', label: '冠状血管', color: '#D91E1E' },
  { id: 'vessel', label: '大血管根部', color: '#4F7FB5' },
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
  { id: 'cortex', label: '大脑皮质（脑回/脑沟）', color: '#C98B76' },
  { id: 'white', label: '白质与基底核', color: '#8A72B0' },
  { id: 'dien', label: '间脑', color: '#C46584' },
  { id: 'stem', label: '脑干', color: '#B58838' },
  { id: 'cerebellum', label: '小脑', color: '#5A9870' },
  { id: 'ventricle', label: '脑室与脑膜', color: '#4A82BD' },
]
function classifyBrain(name: string): LayerId {
  if (/ventricle|aqueduct|choroid|falx|tentorium|dura|diaphragma|interventricular foramen/i.test(name)) return 'ventricle'
  if (/cerebell|vermis|nodul|floccul|tonsil|culmen|declive|folium|lingula|uvula|pyramis|lobule|semilunar|quadrangular|biventer|medullary velum|arbor vitae|peduncle.*cerebell|cerebellar peduncle/i.test(name)) return 'cerebellum'
  if (/midbrain|mesencephal|peduncle|red nucleus|collicul|interpeduncular|^pons|medulla|pyramid|olive|tegmentum|substantia nigra|crus cerebri|oblongata/i.test(name)) return 'stem'
  if (/thalam|hypothalam|geniculate|mamillary|mammillary|habenul|stria medullaris|subthalamic|posterior commissure|optic chiasm|optic tract|pineal|pituitary|hypophysis/i.test(name)) return 'dien'
  if (/callosum|white matter|caudate|lentiform|putamen|pallidus|claustrum|fornix|hippocamp|amygdal|sept|stria terminalis|commissure|endbrain/i.test(name)) return 'white'
  return 'cortex'
}


// ── 内脏与内分泌 ──
export const VISCERA_LAYERS: LayerDef[] = [
  { id: 'digestive', label: '消化系统', color: '#C4685A' },
  { id: 'respiratory', label: '呼吸系统', color: '#568AC4' },
  { id: 'urinary', label: '泌尿系统', color: '#C29A2E' },
  { id: 'repro', label: '男性生殖', color: '#8A69AD' },
  { id: 'endocrine', label: '内分泌腺', color: '#579A70' },
  { id: 'peritoneum', label: '腹膜与系膜', color: '#A9866A' },
]
function classifyViscera(n: string): LayerId {
  if (/thyroid|parathyroid|adrenal|suprarenal|pituitary|hypophysis|pineal|thymus|paraganglion/i.test(n)) return 'endocrine'
  if (/omentum|mesocolon|mesoappendix|mesentery|peritoneum/i.test(n)) return 'peritoneum'
  if (/kidney|renal|ureter|urinary bladder|urethra/i.test(n)) return 'urinary'
  if (/testis|epididymis|deferens|seminal|prostate|ejaculatory|penis|glans|scrotum|spermatic|cavernosum|spongiosum|ovary|uterus|uterine|vagina|clitoris/i.test(n)) return 'repro'
  if (/epiglottis|trachea|bronch|lung|pleura|nasal/i.test(n)) return 'respiratory'
  return 'digestive'
}

// ── 脊柱、胸廓与喉软骨 ──
export const TRUNK_LAYERS: LayerDef[] = [
  { id: 'spine', label: '椎骨与骶尾', color: '#B58B52' },
  { id: 'thorax', label: '肋与胸骨', color: '#D4B46E' },
  { id: 'larynx', label: '喉软骨', color: '#4E82BC' },
  { id: 'joint', label: '椎间盘与关节', color: '#7A66A6' },
]
function classifyTrunk(n: string): LayerId {
  if (/thyroid cartilage|cricoid|arytenoid|corniculate/i.test(n)) return 'larynx'
  if (/rib|sternum|manubrium|xiphoid|costal/i.test(n)) return 'thorax'
  if (/meniscus|disc|symphysis|interpubic|ligament/i.test(n)) return 'joint'
  return 'spine'
}

// ── 四肢骨与骨盆 ──
export const LIMB_LAYERS: LayerDef[] = [
  { id: 'upper', label: '上肢骨（含肩带）', color: '#C5A26B' },
  { id: 'lower', label: '下肢骨与骨盆', color: '#A07850' },
]
function classifyLimb(n: string): LayerId {
  if (/clavicle|scapula|humerus|radius|ulna|metacarpal|phalanx.*hand|finger of hand|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetrum/i.test(n)) return 'upper'
  return 'lower'
}

// ── 肌肉（四个区域包共用一套分层）──
export const MUSCLE_LAYERS: LayerDef[] = [
  { id: 'muscle', label: '肌腹', color: '#B5524A' },
  { id: 'accessory', label: '筋膜·腱鞘·滑囊', color: '#CFAF6A' },
]
function classifyMuscle(n: string): LayerId {
  if (/fascia|aponeurosis|retinaculum|sheath|bursa|tendon|ligament|raphe|linea|trochlea|vinculum|arcade|membrane|capsule|tendinous/i.test(n)) return 'accessory'
  return 'muscle'
}

// ── 动脉 ──
export const ARTERY_LAYERS: LayerDef[] = [
  { id: 'headneck', label: '头颈部动脉', color: '#C62828' },
  { id: 'upper', label: '上肢动脉', color: '#DE4A4A' },
  { id: 'trunk', label: '胸腹盆部动脉', color: '#A31C1C' },
  { id: 'lower', label: '下肢动脉', color: '#D96A45' },
]
function classifyArtery(n: string): LayerId {
  if (/femoral|popliteal|tibial|fibular|peroneal|dorsalis pedis|plantar|sural|genicular|malleolar|tarsal|metatarsal|arcuate|digital|gluteal|obturator|pudendal|profunda femoris|circumflex femoral|descending genicular/i.test(n)) return 'lower'
  if (/axillary|brachial|radial|ulnar|palmar|digital|interosseous|profunda brachii|subscapular|thoraco|suprascapular|circumflex humeral|deep brachial|superior ulnar|inferior ulnar/i.test(n)) return 'upper'
  if (/carotid|vertebral|basilar|cerebral|cerebellar|spinal|ophthalmic|facial|maxillary|lingual|temporal|occipital|thyroid|subclavian|pharyngeal|palatine|alveolar|meningeal|auditory|tympanic|supraorbital|supratrochlear|dorsal nasal|angular|labial|buccal|infraorbital|mental|mylohyoid|sublingual|submental|glandular|pterygoid|masseteric|stylomastoid|auricular|ascending pharyngeal|superior laryngeal|inferior laryngeal|deep temporal|transverse facial/i.test(n)) return 'headneck'
  return 'trunk'
}

// ── 静脉 ──
export const VEIN_LAYERS: LayerDef[] = [
  { id: 'headneck_upper', label: '头颈与上肢静脉', color: '#245B8A' },
  { id: 'trunk', label: '胸腹盆部静脉', color: '#3474A8' },
  { id: 'lower', label: '下肢静脉', color: '#4E93C4' },
]
function classifyVein(n: string): LayerId {
  if (/saphenous|femoral|popliteal|tibial|fibular|peroneal|plantar|foot|toe|hallucis|gluteal|genicular|circumflex femoral|profunda femoris|soleal|malleolar/i.test(n)) return 'lower'
  if (/cephalic|basilic|cubital|brachial|axillary|subclavian|radial|ulnar|median|palmar|digital|dorsal scapular|suprascapular|thoraco|circumflex humeral|jugular|facial|temporal|maxillary|lingual|thyroid|vertebral|ophthalmic|emissary|diploic|dural|sinus|brachiocephalic|angular|pharyngeal|auditory|condylar|mastoid|submental|sublingual|glandular|labial|nasal|palatine|suboccipital|occipital|auricular|retromandibular|labyrinthine|petrosal|cavernous|sphenoparietal|intercavernous|subclavian/i.test(n)) return 'headneck_upper'
  return 'trunk'
}

// ── 脊髓与脊神经 ──
export const SPINAL_LAYERS: LayerDef[] = [
  { id: 'cord', label: '脊髓与脊神经根', color: '#C79A2E' },
  { id: 'peripheral', label: '神经丛与周围神经', color: '#3E8E5A' },
]
function classifySpinal(n: string): LayerId {
  if (/spinal cord|spinal ganglion|anterior horn|posterior horn|lateral horn|central canal|cauda equina|filum|fasciculus|tract|gray matter|white matter|dorsal root|ventral root|spinal roots|spinal nerve\b/i.test(n)) return 'cord'
  return 'peripheral'
}

// ── 脑神经与自主神经 ──
export const CRANIAL_LAYERS: LayerDef[] = [
  { id: 'cranial', label: '脑神经及其分支/核', color: '#C8714A' },
  { id: 'autonomic', label: '自主神经', color: '#7B5CAE' },
]
function classifyCranial(n: string): LayerId {
  if (/sympathetic|parasympathetic|splanchnic|celiac|mesenteric|hypogastric|cardiac plexus|pulmonary plexus|esophageal plexus|aortic plexus|pelvic splanchnic/i.test(n)) return 'autonomic'
  return 'cranial'
}

// ── 视器与耳 ──
export const SENSE_LAYERS: LayerDef[] = [
  { id: 'eye', label: '视器（眼）', color: '#4A86C0' },
  { id: 'ear', label: '耳（前庭蜗器）', color: '#C25A85' },
]
function classifySense(n: string): LayerId {
  if (/cochlea|tympanic|semicircular|labyrinth|auricle|utricle|saccule|ampulla|spiral organ|organ of corti|scala|modiolus|spiral ligament|auditory|pharyngotympanic|stapes|malleus|incus|ear\b|internal acoustic/i.test(n)) return 'ear'
  return 'eye'
}

// 头颈肌单独一套分层：面肌 / 咀嚼肌 / 眼外肌 / 舌咽喉肌 / 颈肌 / 筋膜腱鞘滑囊
export const HEADNECK_LAYERS: LayerDef[] = [
  { id: 'facial', label: '面肌（表情肌）', color: '#C95F7A' },
  { id: 'masticatory', label: '咀嚼肌', color: '#C79A2E' },
  { id: 'eye', label: '眼外肌与眼睑', color: '#4A82BD' },
  { id: 'viscero', label: '舌肌·咽肌·喉肌', color: '#4E9768' },
  { id: 'neck', label: '颈肌与项背深层肌', color: '#BF7040' },
  { id: 'accessory', label: '筋膜·腱鞘·滑囊', color: '#8A72B0' },
]
function classifyHeadneck(n: string): LayerId {
  if (/fascia|aponeurosis|retinaculum|sheath|bursa|tendon|trochlea|raphe|linea|galea/i.test(n)) return 'accessory'
  if (/superior rectus|inferior rectus|medial rectus|lateral rectus|superior oblique|inferior oblique|oblique muscle|levator palpebrae|tendinous ring|tarsal (plate|muscle)|tarsus|orbitalis/i.test(n)) return 'eye'
  if (/masseter|temporalis|pterygoid/i.test(n)) return 'masticatory'
  if (/genioglossus|hyoglossus|styloglossus|palatopharyngeus|stylopharyngeus|constrictor|cricothyroid|cricoarytenoid|arytenoid|thyroarytenoid|aryepiglottic|thyroepiglottic|vocalis|tensor tympani|stapedius|salpingopharyngeus/i.test(n)) return 'viscero'
  if (/frontalis|occipitalis|temporoparietalis|nasalis|orbicularis|zygomaticus|depressor|levator (labii|anguli)|risorius|mentalis|bucinator|buccinator|corrugator|procerus/i.test(n)) return 'facial'
  return 'neck'
}

export const MODEL_PACKAGES: ModelPackage[] = [
  { id: 'skull', tab: '颅骨·颌面', title: '颅骨与颌面', subtitle: '颅骨 23 块 · 下颌骨 · 听小骨 · 恒牙 28 颗 · 鼻软骨', file: 'models/skull.glb', sizeText: '1.1 MB', layers: SKULL_LAYERS, classify: classifySkull },
  { id: 'heart', tab: '心脏', title: '心脏与大血管根部', subtitle: '四腔 · 四个瓣膜 · 乳头肌 · 冠状动脉 · 升主动脉与主动脉弓 · 肺动脉干 · 上/下腔静脉', file: 'models/heart.glb', sizeText: '0.4 MB', layers: HEART_LAYERS, classify: classifyHeart },
  { id: 'brain', tab: '脑', title: '脑', subtitle: '大脑皮质脑回脑沟 · 基底核 · 丘脑与下丘脑 · 脑干 · 小脑 · 脑室与脑膜', file: 'models/brain.glb', sizeText: '3.3 MB', layers: BRAIN_LAYERS, classify: classifyBrain },
  { id: 'viscera', tab: '内脏·内分泌', title: '内脏与内分泌', subtitle: '消化管与消化腺 · 呼吸道与肺 · 肾与膀胱 · 男性生殖 · 甲状腺/肾上腺/垂体等', file: 'models/viscera.glb', sizeText: '2.7 MB', layers: VISCERA_LAYERS, classify: classifyViscera },
  { id: 'trunk', tab: '脊柱·胸廓', title: '脊柱、胸廓与喉软骨', subtitle: '椎骨与骶尾 · 椎间盘与韧带 · 肋与胸骨 · 喉软骨', file: 'models/trunk.glb', sizeText: '2.4 MB', layers: TRUNK_LAYERS, classify: classifyTrunk },
  { id: 'limbs', tab: '四肢骨', title: '四肢骨与骨盆', subtitle: '肩带与上肢骨 · 髋骨、股骨、胫腓骨与足骨', file: 'models/limbs.glb', sizeText: '2.0 MB', layers: LIMB_LAYERS, classify: classifyLimb },
  { id: 'muscle_headneck', tab: '头颈肌', title: '头颈肌', subtitle: '面肌（表情肌：额肌、眼轮匝肌、口轮匝肌、颊肌、颧肌等）· 咀嚼肌 · 眼外肌 · 舌肌与咽喉肌 · 颈肌', file: 'models/muscle_headneck.glb', sizeText: '2.1 MB', layers: HEADNECK_LAYERS, classify: classifyHeadneck },
  { id: 'muscle_trunk', tab: '躯干肌', title: '躯干肌', subtitle: '背肌 · 胸肌 · 膈 · 腹肌与腹直肌鞘 · 盆底与会阴肌', file: 'models/muscle_trunk.glb', sizeText: '5.5 MB', layers: MUSCLE_LAYERS, classify: classifyMuscle },
  { id: 'muscle_upper', tab: '上肢肌', title: '上肢肌', subtitle: '肩肌 · 臂肌 · 前臂肌 · 手肌 · 腱鞘与滑膜囊', file: 'models/muscle_upper.glb', sizeText: '2.4 MB', layers: MUSCLE_LAYERS, classify: classifyMuscle },
  { id: 'muscle_lower', tab: '下肢肌', title: '下肢肌', subtitle: '髋肌 · 大腿肌 · 小腿肌 · 足肌 · 腱鞘与滑膜囊', file: 'models/muscle_lower.glb', sizeText: '4.2 MB', layers: MUSCLE_LAYERS, classify: classifyMuscle },
  { id: 'arteries', tab: '动脉', title: '全身动脉', subtitle: '颈总/颈内外动脉 · 主动脉及其分支 · 四肢动脉', file: 'models/arteries.glb', sizeText: '2.9 MB', layers: ARTERY_LAYERS, classify: classifyArtery },
  { id: 'veins', tab: '静脉', title: '全身静脉', subtitle: '上、下腔静脉系 · 头颈与四肢静脉 · 盆腔静脉', file: 'models/veins.glb', sizeText: '1.8 MB', layers: VEIN_LAYERS, classify: classifyVein },
  { id: 'spinal_nerves', tab: '脊髓·脊神经', title: '脊髓与脊神经', subtitle: '脊髓灰白质与传导束 · 脊神经根 · 颈丛、臂丛、腰丛、骶丛及分支', file: 'models/spinal_nerves.glb', sizeText: '1.6 MB', layers: SPINAL_LAYERS, classify: classifySpinal },
  { id: 'cranial_autonomic', tab: '脑神经·自主', title: '脑神经与自主神经', subtitle: '12 对脑神经及分支（三叉、面、迷走等）· 脑神经核 · 交感干与内脏神经', file: 'models/cranial_autonomic.glb', sizeText: '1.0 MB', layers: CRANIAL_LAYERS, classify: classifyCranial },
  { id: 'sense_eye_ear', tab: '视器·耳', title: '视器与耳', subtitle: '眼球壁与内容物 · 眼副器（泪器、眼睑）· 鼓膜、鼓室与内耳', file: 'models/sense_eye_ear.glb', sizeText: '0.4 MB', layers: SENSE_LAYERS, classify: classifySense },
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
