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

const SPECS = [
  { id: 'skull', src: 'skeleton', re: SKULL_RE, exclude: null },
  { id: 'heart', src: 'cardiovascular', re: HEART_RE, exclude: HEART_EXCLUDE },
  { id: 'brain', src: 'nervous', re: BRAIN_RE, exclude: BRAIN_EXCLUDE },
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
const keepNode = (spec, name) => !!name && spec.re.test(name) && !(spec.exclude && spec.exclude.test(name));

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
      .setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 5, decodeSpeed: 5 });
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

  // 4) 写出标签 + 每包节点/别名表
  const outLabels = {
    _meta: {
      source: '242_lab-human-anatomy（Liyucheng1997）— CC BY-SA 4.0；上游 BodyParts3D（DBCLS）CC BY-SA 2.1 JP；Z-Anatomy CC BY-SA 4.0',
      commit: 'f81491d245a069fe49882a1770d5bb7342c120c7',
      builtAt: '2026-12-27',
      note: '键=GLB 原始节点名；中文名出自全国科学技术名词审定委员会《人体解剖学名词》第二版；简介/功能参考人卫《系统解剖学》第9版，使用前需对照第10版核对',
    },
    nodes: labels,
    packages,
  };
  fs.writeFileSync(path.join(OUT_MODELS, 'anatomy-labels.json'), JSON.stringify(outLabels));
  console.log(`✔ anatomy-labels.json：${(fs.statSync(path.join(OUT_MODELS, 'anatomy-labels.json')).size / 1024).toFixed(0)} KB；包：${Object.entries(packages).map(([k, v]) => `${k}=${v.count}`).join('、')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
