#!/usr/bin/env node
// 系解通 · 3D 模型处理管线（S6.2）
// 输入（不进 git，需先下载到 资料/_3d/242/）：
//   models/{skeleton,muscular,cardiovascular,nervous,visceral}.glb   —— 主源 242_lab-human-anatomy（CC BY-SA 4.0，commit f81491d2…）
//   anatomy.json（1369 个结构的中文名/英文/拉丁/系统/简介/功能）
//   draco/{draco_decoder.js,draco_decoder.wasm,draco_wasm_wrapper.js}
// 输出（进 git）：
//   public/models/skull.glb            —— 从 skeleton.glb 拆出的颅骨包（颅骨 23 块 + 听小骨 6 + 牙 32 + 鼻软骨 5 + 鼻旁窦/筛小房 8）
//   public/models/anatomy-labels.json  —— 模型节点名 → 中文名/英文/拉丁/系统/简介/功能（供 3D 查看器点选显示）
//   public/draco/*                     —— Draco 解码器（three.js DRACOLoader 用，Apache-2.0，来自 242 仓库 public/draco）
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

// 颅骨包包含的节点（按 Z-Anatomy 英文节点名匹配）
const SKULL_RE = new RegExp(
  [
    'parietal bone', 'frontal bone', 'occipital bone', 'sphenoid bone', 'temporal bone', 'ethmoid bone',
    'inferior nasal concha', 'lacrimal bone', 'nasal bone', 'maxilla', 'palatine bone', 'zygomatic bone',
    'mandible', 'hyoid bone', 'vomer', 'malleus', 'incus', 'stapes',
    'incisor', 'canine', 'premolar', 'molar', 'alar cartilage', 'nasal septal cartilage',
  ].join('|'),
  'i',
);

function readGlbJson(file) {
  const buf = fs.readFileSync(file);
  const jlen = buf.readUInt32LE(12);
  return JSON.parse(buf.toString('utf8', 20, 20 + jlen));
}

// 节点名 → anatomy.json 的键：去 .001 后缀、去 .l/.r 侧别、小写
function normKey(name) {
  let s = name.replace(/\.\d+$/, '').replace(/\.(l|r)$/i, '').trim().toLowerCase();
  return s;
}
// 二次归一（脑沟/脑回名带括号、星号）
function looseKeys(name) {
  const base = normKey(name);
  const noStar = base.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  const noParen = base.replace(/\([^)]*\)/g, '').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  return [base, noStar, noParen];
}

async function main() {
  fs.mkdirSync(OUT_MODELS, { recursive: true });
  fs.mkdirSync(OUT_DRACO, { recursive: true });

  // 1) 复制 Draco 解码器
  for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
    fs.copyFileSync(path.join(SRC, 'draco', f), path.join(OUT_DRACO, f));
  }
  console.log('✔ Draco 解码器 → public/draco/');

  // 2) 结构数据 → 标签映射
  const anatomy = JSON.parse(fs.readFileSync(path.join(SRC, 'anatomy.json'), 'utf8'));
  const lower = new Map(Object.keys(anatomy).map((k) => [k.toLowerCase(), k]));
  const labels = {};
  const packages = {};
  const stats = {};
  // three.js GLTFLoader 会把节点名里的空白换成 _、删去 [ ] . : / 等字符
  const sanitize = (n) => n.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
  for (const pkg of PKGS) {
    const file = path.join(SRC, 'models', `${pkg}.glb`);
    if (!fs.existsSync(file)) { console.log(`  （跳过 ${pkg}.glb：文件不存在）`); continue; }
    const j = readGlbJson(file);
    let hit = 0; const miss = [];
    const aliases = {};
    const names = [];
    for (const node of j.nodes || []) {
      const name = node.name;
      if (!name) continue;
      aliases[sanitize(name)] = name;
      names.push(name);
      let key = null;
      for (const cand of looseKeys(name)) {
        if (lower.has(cand)) { key = lower.get(cand); break; }
      }
      if (key) {
        const a = anatomy[key];
        labels[name] = {
          zh: a.zh, en: a.en, la: a.la || '', sys: a.sys, intro: a.intro || '', func: a.func || '', wd: a.wd || '',
        };
        hit++;
      } else miss.push(name);
    }
    packages[pkg] = { count: names.length, aliases };
    if (pkg === 'skeleton') {
      const skullNames = names.filter((n) => SKULL_RE.test(n));
      packages.skull = { count: skullNames.length, nodes: skullNames, aliases: Object.fromEntries(skullNames.map((n) => [sanitize(n), n])) };
    }
    stats[pkg] = { nodes: (j.nodes || []).length, hit, miss };
  }
  const outLabels = {
    _meta: {
      source: '242_lab-human-anatomy（Liyucheng1997）— CC BY-SA 4.0；上游 BodyParts3D（DBCLS）CC BY-SA 2.1 JP；Z-Anatomy CC BY-SA 4.0',
      commit: 'f81491d245a069fe49882a1770d5bb7342c120c7',
      builtAt: '2026-12-27',
      note: '键=GLB 节点名；中文名出自全国名词科学技术名词审定委员会《人体解剖学名词》第二版；简介/功能参考人卫《系统解剖学》第9版，使用前需对照第10版核对',
    },
    nodes: labels,
    packages,
  };
  fs.writeFileSync(path.join(OUT_MODELS, 'anatomy-labels.json'), JSON.stringify(outLabels));
  console.log('✔ anatomy-labels.json：' + Object.keys(labels).length + ' 个节点已匹配');
  for (const [k, v] of Object.entries(stats)) {
    console.log(`  ${k}: ${v.hit}/${v.nodes} 匹配（${((v.hit / v.nodes) * 100).toFixed(0)}%）` + (v.miss.length ? ' 未匹配：' + v.miss.slice(0, 4).join(' | ') + (v.miss.length > 4 ? ` …等 ${v.miss.length} 条` : '') : ''));
  }

  // 3) 拆颅骨包：从 skeleton.glb 只保留颅骨相关节点
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });
  const doc = await io.read(path.join(SRC, 'models', 'skeleton.glb'));
  const rootNode = doc.getRoot();
  const keep = [], dropCount = { n: 0 };
  for (const node of rootNode.listNodes()) {
    const name = node.getName() || '';
    if (SKULL_RE.test(name)) keep.push(name);
    else dropCount.n++;
  }
  for (const node of [...rootNode.listNodes()]) {
    const name = node.getName() || '';
    if (SKULL_RE.test(name)) continue;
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
  // 重新用 Draco 压缩写出（与原包一致的压缩比）
  const dracoExt = doc.createExtension(KHRDracoMeshCompression)
    .setRequired(true)
    .setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 5, decodeSpeed: 5 });
  void dracoExt;
  const skullOut = path.join(OUT_MODELS, 'skull.glb');
  await io.write(skullOut, doc);
  const skullSize = fs.statSync(skullOut).size;
  const back = readGlbJson(skullOut);
  console.log(`✔ public/models/skull.glb：${keep.length} 个节点（原 ${keep.length + dropCount.n} 个，去掉 ${dropCount.n} 个），${(skullSize / 1048576).toFixed(2)} MB，扩展 ${JSON.stringify(back.extensionsUsed || [])}`);
  if (skullSize > 15 * 1048576) { console.error('✘ 颅骨包超过 15MB'); process.exit(1); }
  // 检查颅骨节点全部有中文标签
  const noLabel = keep.filter((n) => !labels[n]);
  console.log(noLabel.length ? '⚠️ 颅骨包无标签节点：' + noLabel.join('、') : '✔ 颅骨包全部节点都有中文标签');
}

main().catch((e) => { console.error(e); process.exit(1); });
