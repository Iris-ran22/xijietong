#!/usr/bin/env node
// 系解通 · 3D 模型处理管线（S6.2 起，S6.4 扩展心脏/脑）
// 输入（不进 git，需先下载到 资料/_3d/242/）：
//   models/{skeleton,muscular,cardiovascular,nervous,visceral}.glb   —— 主源 242_lab-human-anatomy（CC BY-SA 4.0，commit f81491d2…）
//   anatomy.json（1369 个结构的中文名/英文/拉丁/系统/简介/功能）
//   draco/{draco_decoder.js,draco_decoder.wasm,draco_wasm_wrapper.js}
// 输出（进 git）：
//   public/models/skull.glb  —— 颅骨与颌面（来自 skeleton.glb）
//   public/models/heart.glb  —— 心脏与大血管根部（来自 cardiovascular.glb）
//   public/models/brain.glb  —— 脑（来自 nervous.glb：端脑、间脑、脑干、小脑、脑室与脑膜）
//   public/models/anatomy-labels.json —— 节点名 → 中文名/英文/拉丁/系统/简介/功能 + 每个模型包的节点/别名表
//   public/draco/*           —— Draco 解码器（Apache-2.0，来自 242 仓库 public/draco）
// 用法：node tools/build-models.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3d';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, '资料', '_3d', '242');
const OUT_MODELS = path.join(root, 'public', 'models');
const OUT_DRACO = path.join(root, 'public', 'draco');
const PKGS = ['skeleton', 'muscular', 'cardiovascular', 'nervous', 'visceral'];

// 各模型包：从哪个源 GLB 取哪些节点（按 Z-Anatomy 英文节点名匹配）
const SKULL_RE = new RegExp(
  [
    'parietal bone', 'frontal bone', 'occipital bone', 'sphenoid bone', 'temporal bone', 'ethmoid bone',
    'inferior nasal concha', 'lacrimal bone', 'nasal bone', 'maxilla', 'palatine bone', 'zygomatic bone',
    'mandible', 'hyoid bone', 'vomer', 'malleus', 'incus', 'stapes',
    'incisor', 'canine', 'premolar', 'molar', 'alar cartilage', 'nasal septal cartilage',
  ].join('|'),
  'i',
);
const HEART_RE = /atrium|ventricle|leaflet|papillary|chordae|coronary|valve|ascending aorta|aortic arch|pulmonary trunk|vena cava|brachiocephalic vein|cardiac vein|coronary sinus|ligamentum arteriosum|pulmonary veins|trabecula|pectinate|auricle|circumflex branch|interventricular branch/i;
const HEART_EXCLUDE = /humeral|femoral|scapular|iliac/i; // 排除旋肱/旋股等四肢血管
const BRAIN_RE = new RegExp(
  [
    'gyrus', 'gyri', 'sulcus', 'sulci', 'cortex', 'cerebr', 'thalam', 'hypothalam', 'epithalam', 'geniculate',
    'mamillary', 'mammillary', 'habenul', 'stria medullaris', 'stria terminalis', 'subthalamic', 'midbrain',
    'mesencephal', 'peduncle', 'crus cerebri', 'red nucleus', 'collicul', 'interpeduncular', 'aqueduct', '^pons',
    'medulla oblongata', 'pyramid', 'olive', 'fourth ventricle', 'third ventricle', 'lateral ventricle',
    'interventricular foramen', 'choroid plexus', 'corpus callosum', 'commissure', 'fornix', 'hippocamp',
    'amygdal', 'sept', 'claustrum', 'caudate', 'lentiform', 'putamen', 'pallidus', 'white matter', 'vermis',
    'nodul', 'floccul', 'tonsil', 'culmen', 'declive', 'folium', 'lingula', 'central lobule', 'lobule',
    'semilunar', 'quadrangular', 'biventer', 'medullary velum', 'uvula', 'pyramis', 'falx', 'tentorium',
    'diaphragma', 'dura', 'pole', 'orbital', 'temporal', 'frontal', 'parietal', 'occipital', 'insula',
    'island', 'cingulate', 'paracentral', 'precentral', 'postcentral', 'uncus', 'precuneus', 'cuneus',
    'optic chiasm', 'optic tract', 'pineal', 'pituitary', 'hypophysis', 'olfactory bulb', 'olfactory tract',
    'olfactory sulcus', 'parahippocampal', 'tegmentum', 'substantia nigra', 'lat_fis', 'spinal', 'fasciculus',
  ].join('|'),
  'i',
);
const BRAIN_EXCLUDE = /spinal|spinothalamic|spinocerebellar|corticospinal|rubrospinal|tectospinal|reticulospinal|vestibulospinal|fasciculus|\bnerve\b|ganglion|sympathetic|plexus|oculomotor|trochlear|abducens|trigeminal|facial nucleus|vestibular|cochlear|hypoglossal|ambiguus|salivatory|accessory|solitary/i;

// ── 拆分规则（全部按 Z-Anatomy 英文节点名匹配）──
const heartKeep = (n) => HEART_RE.test(n) && !HEART_EXCLUDE.test(n);
const veinRe = /vein|venous|vena|jugular|saphenous|sinus|plexus/i;
const isVein = (n) => veinRe.test(n) && !/artery|arterial/i.test(n);
const LIMB_RE = /clavicle|scapula|humerus|radius|ulna|metacarpal|phalanx.*hand|finger of hand|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetrum|hip bone|femur|patella|tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiform|metatarsal|finger of foot|sesamoid/i;
// 肌肉按区域四分包（顺序很重要：先躯干/上下肢特征词，再头颈，兜底按筋膜鞘等附属结构所在部位）
function muscleRegion(n) {
  if (/latissimus|trapezius|rhomboid|serratus|pectoralis|intercostal|diaphragm|transversus thoracis|subcostalis|levatores costarum|external oblique|internal oblique|transversus abdominis|rectus abdominis|pyramidalis|quadratus lumborum|iliocostalis|longissimus (thoracis|cervicis|lumborum)|spinalis (thoracis|cervicis)|splenius (cervicis|thoracis)|semispinalis (thoracis|cervicis)|multifidus|rotatores|interspinales|intertransversarii|thoracolumbar fascia|linea alba|rectus sheath|cremaster|coccygeus|levator ani|sphincter ani|transversus perinei|ischiocavernosus|bulbospongiosus|external urethral sphincter|pelvic diaphragm|arcus tendineus|anococcygeal|perineal membrane/i.test(n)) return 'muscle_trunk';
  if (/deltoid|supraspinatus|infraspinatus|teres|subscapularis|biceps brachii|triceps brachii|coracobrachialis|brachialis|brachioradialis|pronator|flexor carpi|extensor carpi|palmaris|flexor digitorum (superficialis|profundus)|extensor digitorum(?! longus| brevis)|extensor indicis|extensor digiti minimi|abductor pollicis|extensor pollicis|flexor pollicis|adductor pollicis|opponens|palmaris brevis|thenar|hypothenar|dorsal interossei|palmar interossei|interosseous membrane of forearm/i.test(n)) return 'muscle_upper';
  if (/gluteus|tensor fasciae latae|piriformis|obturator|gemellus|quadratus femoris|biceps femoris|semitendinosus|semimembranosus|sartorius|quadriceps|rectus femoris|vastus|adductor (longus|brevis|magnus|minimus)|gracilis|pectineus|iliopsoas|iliacus|psoas|tibialis|gastrocnemius|soleus|plantaris|popliteus|fibularis|peroneus|extensor hallucis|extensor digitorum longus|extensor digitorum brevis|flexor hallucis|flexor digitorum longus|flexor digitorum brevis|abductor hallucis|abductor digiti minimi|quadratus plantae|dorsal interossei of foot|plantar interossei|fascia lata|iliotibial|patellar ligament|tibial collateral|fibular collateral|interosseous membrane of leg/i.test(n)) return 'muscle_lower';
  if (/superior rectus|inferior rectus|medial rectus|lateral rectus|superior oblique|inferior oblique|levator palpebrae|tendinous ring|tarsal plate|orbitalis|orbicularis|epicranius|occipitofrontalis|frontalis|occipitalis|epicranial|galea|temporoparietalis|nasalis|zygomaticus|depressor|levator labii|levator anguli|risorius|mentalis|bucinator|buccinator|corrugator|procerus|masseter|pterygoid|temporalis|genioglossus|hyoglossus|styloglossus|stylopharyngeus|palatopharyngeus|constrictor|cricothyroid|cricoarytenoid|arytenoid|thyroarytenoid|aryepiglottic|thyroepiglottic|vocalis|sternocleidomastoid|digastric|mylohyoid|stylohyoid|geniohyoid|omohyoid|sternohyoid|sternothyroid|thyrohyoid|platysma|scalene|longus capitis|longus colli|rectus capitis|obliquus capitis|semispinalis capitis|splenius capitis|longissimus capitis|spinalis capitis|longissimus cervicis|ilic?ocostalis cervicis|spinalis cervicis|interspinales cervicis|intertransversarii.*cervicis|olfactory|tensor tympani|stapedius|salpingopharyngeus/i.test(n)) return 'muscle_headneck';
  // 兜底：筋膜、腱鞘、滑膜囊、支持带等附属结构按所在部位
  if (/hand|finger|wrist|carpal|palmar|radial|ulnar|arm|shoulder|axillary|elbow|brachial/i.test(n)) return 'muscle_upper';
  if (/leg|foot|toe|knee|patell|tibial|fibular|peroneal|hallucis|achilles|calcaneal|femoral|gluteal|popliteal|saphenous/i.test(n)) return 'muscle_lower';
  if (/neck|cervical|head|capitis|facial|masseter|temporal|mastoid|styloid|hyoid|tongue|palat|pharyn|laryn|arytenoid|thyro|cricoid|epiglot|pterygoid|mandibul|orbital|eye|palpebr|tarsal|conjunctiv|oral|buccal|cheek|labial|zygomatic|nasal/i.test(n)) return 'muscle_headneck';
  return 'muscle_trunk';
}
// 骨骼剩余：脊柱胸廓 vs 四肢骨
const limbBone = (n) => LIMB_RE.test(n);
const trunkBone = (n) => !SKULL_RE.test(n) && !LIMB_RE.test(n);
// 神经剩余（非脑）：视器与耳 / 脊髓与脊神经 / 脑神经与自主神经
const brainKeep = (n) => BRAIN_RE.test(n) && !BRAIN_EXCLUDE.test(n);
function senseKind(n) {
  if (/cochlea|tympanic membrane|tympanic cavity|semicircular|membranous labyrinth|bony labyrinth|pharyngotympanic|auditory tube|auricle|utricle|saccule|ampulla|spiral organ|organ of corti|scala|modiolus|spiral ligament|internal ear|external ear|middle ear|internal acoustic|stapes|malleus|incus/i.test(n)) return 'ear';
  return 'eye';
}
const eyeEar = (n) => !brainKeep(n) && /eyeball|eye|cornea|sclera|iris|lens|retina|vitreous|choroid|ciliary body|ciliary muscle|lacrimal|nasolacrimal|conjunctiv|palpebra|tarsus|cochlea|tympanic membrane|tympanic cavity|semicircular|membranous labyrinth|bony labyrinth|pharyngotympanic|auditory tube|auricle|utricle|saccule|ampulla|spiral organ|organ of corti|scala|modiolus|spiral ligament|internal ear|external ear|middle ear|stapes|malleus|incus/i.test(n) && !/nerve|chorda|nucleus|nuclei|ganglion|tract|plexus/i.test(n);
function spinalKind(n) {
  if (/spinal cord|spinal ganglion|dorsal root|ventral root|anterior horn|posterior horn|lateral horn|central canal|cauda equina|filum|fasciculus|tract|gray matter|white matter|spinal roots|spinal nerve/i.test(n)) return 'cord';
  return 'peripheral';
}
const spinalNerve = (n) => !brainKeep(n) && !eyeEar(n) && /spinal cord|spinal ganglion|dorsal root|ventral root|anterior horn|posterior horn|lateral horn|central canal|cauda equina|filum|fasciculus|tract|gray matter|white matter|spinal nerve|spinal root|brachial plexus|cervical plexus|lumbar plexus|sacral plexus|coccygeal plexus|cords? of brachial|trunk of brachial|division of (superior|middle|inferior)|roots of brachial|phrenic nerve|intercostal nerve|subcostal nerve|radial nerve|median nerve|ulnar nerve|musculocutaneous nerve|axillary nerve|femoral nerve|sciatic nerve|tibial nerve|fibular nerve|obturator nerve|gluteal nerve|pudendal nerve|saphenous nerve|sural nerve|plantar nerve|palmar|digital|dorsal scapular|long thoracic|thoracodorsal|subscapular nerve|suprascapular nerve|subclavian nerve|pectoral nerve|iliohypogastric|ilioinguinal|genitofemoral|cutane|anococcygeal|nerve to (obturator|piriformis|quadratus|levator|sphincter|iliacus|psoas)|anterior rami|posterior rami|communicating branch|muscular branches|articular branch|deep branch|superficial branch|posterior interosseous|anterior interosseous|intercostobrachial|sacral splanchnic/i.test(n);
const cranialAutonomic = (n) => !brainKeep(n) && !eyeEar(n) && !spinalNerve(n);
// 内脏：单个包，按系统分层（在 registry 里做显示分层；这里全收）
const visceraKeep = (n) => !!n;
const SPECS = [
  { id: 'skull', src: 'skeleton', keep: (n) => SKULL_RE.test(n) },
  { id: 'heart', src: 'cardiovascular', keep: heartKeep },
  { id: 'brain', src: 'nervous', keep: brainKeep },
  { id: 'viscera', src: 'visceral', keep: visceraKeep },
  { id: 'trunk', src: 'skeleton', keep: trunkBone },
  { id: 'limbs', src: 'skeleton', keep: limbBone },
  { id: 'muscle_headneck', src: 'muscular', keep: (n) => muscleRegion(n) === 'muscle_headneck' },
  { id: 'muscle_trunk', src: 'muscular', keep: (n) => muscleRegion(n) === 'muscle_trunk' },
  { id: 'muscle_upper', src: 'muscular', keep: (n) => muscleRegion(n) === 'muscle_upper' },
  { id: 'muscle_lower', src: 'muscular', keep: (n) => muscleRegion(n) === 'muscle_lower' },
  { id: 'arteries', src: 'cardiovascular', keep: (n) => !heartKeep(n) && !isVein(n) },
  { id: 'veins', src: 'cardiovascular', keep: (n) => !heartKeep(n) && isVein(n) },
  { id: 'spinal_nerves', src: 'nervous', keep: spinalNerve },
  { id: 'cranial_autonomic', src: 'nervous', keep: cranialAutonomic },
  { id: 'sense_eye_ear', src: 'nervous', keep: eyeEar },
];

function readGlbJson(file) {
  const buf = fs.readFileSync(file);
  const jlen = buf.readUInt32LE(12);
  return JSON.parse(buf.toString('utf8', 20, 20 + jlen));
}
// 与 three.js PropertyBinding.sanitizeNodeName 一致（GLTFLoader 加载后会清洗节点名）
const sanitize = (n) => n.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
const normKey = (name) => name.replace(/\.\d+$/, '').replace(/\.(l|r)$/i, '').trim().toLowerCase();
function looseKeys(name) {
  const base = normKey(name);
  return [
    base,
    base.replace(/\*/g, '').replace(/\s+/g, ' ').trim(),
    base.replace(/\([^)]*\)/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim(),
  ];
}
const keepNode = (spec, name) => !!name && spec.keep(name);

async function main() {
  fs.mkdirSync(OUT_MODELS, { recursive: true });
  fs.mkdirSync(OUT_DRACO, { recursive: true });

  // 1) Draco 解码器
  for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    fs.copyFileSync(path.join(SRC, 'draco', f), path.join(OUT_DRACO, f));
  }
  console.log('✔ Draco 解码器 → public/draco/');

  // 2) 结构数据 → 标签映射（全部 5 个源包的节点）
  const anatomy = JSON.parse(fs.readFileSync(path.join(SRC, 'anatomy.json'), 'utf8'));
  const lower = new Map(Object.keys(anatomy).map((k) => [k.toLowerCase(), k]));
  const labels = {};
  const stats = {};
  for (const pkg of PKGS) {
    const file = path.join(SRC, 'models', `${pkg}.glb`);
    if (!fs.existsSync(file)) { console.log(`  （跳过 ${pkg}.glb：文件不存在）`); continue; }
    const j = readGlbJson(file);
    let hit = 0; const miss = [];
    for (const node of j.nodes || []) {
      const name = node.name;
      if (!name) continue;
      let key = null;
      for (const cand of looseKeys(name)) { if (lower.has(cand)) { key = lower.get(cand); break; } }
      if (key) {
        const a = anatomy[key];
        labels[name] = { zh: a.zh, en: a.en, la: a.la || '', sys: a.sys, intro: a.intro || '', func: a.func || '', wd: a.wd || '' };
        hit++;
      } else miss.push(name);
    }
    stats[pkg] = { nodes: (j.nodes || []).length, hit, miss };
  }
  console.log(`✔ 标签映射：${Object.keys(labels).length} 个节点`);
  for (const [k, v] of Object.entries(stats)) {
    console.log(`  ${k}: ${v.hit}/${v.nodes} 匹配（${((v.hit / v.nodes) * 100).toFixed(0)}%）` + (v.miss.length ? ' 未匹配：' + v.miss.slice(0, 3).join(' | ') + (v.miss.length > 3 ? ` …等 ${v.miss.length} 条` : '') : ''));
  }

  // 3) 按包剪枝并 Draco 重压写出
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });
  const packages = {};
  for (const spec of SPECS) {
    const srcFile = path.join(SRC, 'models', `${spec.src}.glb`);
    const srcJson = readGlbJson(srcFile);
    const kept = (srcJson.nodes || []).map((n) => n.name).filter((n) => keepNode(spec, n));
    const doc = await io.read(srcFile);
    const rootNode = doc.getRoot();
    let dropped = 0;
    for (const node of [...rootNode.listNodes()]) {
      const name = node.getName() || '';
      if (keepNode(spec, name)) continue;
      dropped++;
      const mesh = node.getMesh();
      node.dispose();
      if (mesh && mesh.listParents().every((p) => p === rootNode)) {
        for (const prim of mesh.listPrimitives()) {
          for (const attr of prim.listAttributes()) attr.dispose();
          const idx = prim.getIndices(); if (idx) idx.dispose();
          for (const target of prim.listTargets()) target.dispose();
          prim.dispose();
        }
        mesh.dispose();
      }
    }
    doc.createExtension(KHRDracoMeshCompression)
      .setRequired(true)
      .setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 5, decodeSpeed: 5, quantizationBits: { POSITION: 11, NORMAL: 8, TEX_COORD: 10, GENERIC: 8, COLOR: 8 } });
    const outFile = path.join(OUT_MODELS, `${spec.id}.glb`);
    await io.write(outFile, doc);
    const size = fs.statSync(outFile).size;
    const back = readGlbJson(outFile);
    const noLabel = kept.filter((n) => !labels[n]);
    packages[spec.id] = {
      count: kept.length,
      nodes: kept,
      aliases: Object.fromEntries(kept.map((n) => [sanitize(n), n])),
    };
    console.log(`✔ public/models/${spec.id}.glb：${kept.length} 个节点（去掉 ${dropped} 个），${(size / 1048576).toFixed(2)} MB，扩展 ${JSON.stringify(back.extensionsUsed || [])}`);
    if (size > 15 * 1048576) { console.error(`✘ ${spec.id}.glb 超过 15MB`); process.exit(1); }
    if (noLabel.length) console.warn(`⚠️ ${spec.id} 包无标签节点：${noLabel.join('、')}`);
  }

  // 4) 每包一个标签文件（体积小、按需加载）+ 全库结构名索引（供题目解析里匹配 3D 结构）
  const labelsDir = path.join(OUT_MODELS, 'labels');
  fs.mkdirSync(labelsDir, { recursive: true });
  for (const spec of SPECS) {
    const p = packages[spec.id];
    const nodes = {};
    for (const n of p.nodes) if (labels[n]) nodes[n] = labels[n];
    fs.writeFileSync(path.join(labelsDir, spec.id + '.json'), JSON.stringify({
      _meta: {
        source: '242_lab-human-anatomy（Liyucheng1997）— CC BY-SA 4.0；上游 BodyParts3D（DBCLS）— CC BY-SA 2.1 JP；Z-Anatomy — CC BY-SA 4.0',
        commit: 'f81491d245a069fe49882a1770d5bb7342c120c7',
        note: '中文名出自全国科学技术名词审定委员会《人体解剖学名词》第二版；简介/功能参考人卫《系统解剖学》第9版，使用前需对照第10版核对',
      },
      count: p.nodes.length,
      aliases: p.aliases,
      nodes,
    }));
  }
  const oldBig = path.join(OUT_MODELS, 'anatomy-labels.json');
  if (fs.existsSync(oldBig)) fs.unlinkSync(oldBig);
  // 结构名索引：候选名 → [包 id, 节点名, 显示中文名]
  // 候选名＝完整中文名、去掉“后尖/前乳头肌/分叉/胸部”等后缀、去掉开头“左/右”，方便解析文字里部分命中
  const suffixList = ['后尖', '前尖', '隔侧尖', '前半月瓣', '左半月瓣', '右半月瓣', '左冠瓣', '右冠瓣', '无冠瓣', '后乳头肌', '前乳头肌', '隔侧乳头肌', '后静脉', '前静脉', '分叉', '胸部', '腹部', '右后侧支', '室间隔支', '上段', '下段', '前段', '后段', '外侧段', '内侧段', '中段', '上叶', '下叶', '中叶', '左叶', '右叶', '浅部', '深部', '前部', '后部', '上部', '下部', '内侧部', '外侧部', '左部', '右部'];
  const idx = {};
  for (const spec of SPECS) {
    const p = packages[spec.id];
    for (const n of p.nodes) {
      const lab = labels[n];
      if (!lab) continue;
      const zh = lab.zh;
      const cands = new Set([zh]);
      for (const suf of suffixList) {
        if (zh.endsWith(suf) && zh.length - suf.length >= 2) cands.add(zh.slice(0, -suf.length));
      }
      for (const c of [...cands]) {
        if (/^[左右]/.test(c) && c.length >= 3) cands.add(c.slice(1));
      }
      for (const c of cands) {
        if (c.length < 2) continue;
        if (!idx[c]) idx[c] = [];
        if (!idx[c].some((e) => e[0] === spec.id && e[1] === n)) idx[c].push([spec.id, n, zh]);
      }
    }
  }
  fs.writeFileSync(path.join(OUT_MODELS, 'structure-index.json'), JSON.stringify(idx));
  const labSize = fs.readdirSync(labelsDir).reduce((t, f) => t + fs.statSync(path.join(labelsDir, f)).size, 0);
  console.log(`✔ labels/：${SPECS.length} 个文件共 ${(labSize / 1024).toFixed(0)} KB；structure-index.json：${Object.keys(idx).length} 个候选名 ${(fs.statSync(path.join(OUT_MODELS, 'structure-index.json')).size / 1024).toFixed(0)} KB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
