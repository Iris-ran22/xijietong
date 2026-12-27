# 3D 模型与结构数据的许可与署名（LICENSE-3D）

本仓库的**软件代码**采用其原有许可；但以下 **3D 模型与结构数据文件**采用
**Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0）** 许可：
https://creativecommons.org/licenses/by-sa/4.0/

- `public/models/*.glb`（共 15 个包：`skull` 颅骨与颌面、`heart` 心脏、`brain` 脑、`viscera` 内脏与内分泌、`trunk` 脊柱胸廓与喉软骨、`limbs` 四肢骨、`muscle_headneck/trunk/upper/lower` 四组肌肉、`arteries` 动脉、`veins` 静脉、`spinal_nerves` 脊髓与脊神经、`cranial_autonomic` 脑神经与自主神经、`sense_eye_ear` 视器与耳）
- `public/models/labels/*.json`（各模型包的结构名与简介/功能映射）、`public/models/structure-index.json`（结构名索引，用于题目解析匹配 3D 结构）
- `public/draco/*` 为 Google Draco 解码器（Apache License 2.0），随 three.js 加载使用

## 来源与归属（必须保留）

- **242_lab-human-anatomy**（Z-Anatomy 中文重制版，Liyucheng1997 等）
  https://github.com/Liyucheng1997/242_lab-human-anatomy
  固定版本 commit `f81491d245a069fe49882a1770d5bb7342c120c7`
  模型与结构数据——**CC BY-SA 4.0**。
  结构中文名出自全国科学技术名词审定委员会《人体解剖学名词》第二版；
  英文/拉丁名出自 Terminologia Anatomica 第 2 版（FIPAT/IFAA 2019）；
  简介/功能参考人民卫生出版社《系统解剖学》第 9 版及公开教学资料（Kenhub 中文版、IMAIOS）。
- **Z-Anatomy – The libre 3D atlas of anatomy** — CC BY-SA 4.0
  https://github.com/Z-Anatomy/Models-of-human-anatomy
- **BodyParts3D – The Database Center for Life Science – CC BY-SA 2.1 Japan**（上游历史署名）

## 我们对模型做的修改

- `tools/build-models.mjs`：把 5 个源包按系统/区域拆成 15 个模型包（全部 2366 个节点，详见 `docs/09`），重新以 Draco 压缩写出；
- 由 `anatomy.json` 生成 `public/models/labels/<包>.json`（按 GLB 节点名建立中文/英文/拉丁/系统/简介/功能映射）与 `public/models/structure-index.json`（结构名候选索引）；所有模型在 11 位位置量化下重新 Draco 压缩；
- 依据 **CC BY-SA 4.0 相同方式共享**条款，上述修改后的模型与映射文件同样以 CC BY-SA 4.0 开放。

## 如使用补源（中文版 human-atlas）

- **BodyParts3D**，© The Database Center for Life Science，CC BY 4.0
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- **Z-Anatomy – The open source atlas of anatomy** — CC BY-SA 4.0（补丁部分；
  按上游要求同时保留 `BodyParts3D – CC BY-SA 2.1 Japan` 历史署名）
- **人体解剖图谱中文版** https://github.com/zhouyongqiang228/body
  （代码 MIT；源自 ashemag/human-atlas，代码 MIT）
  固定版本 commit `c15e80648414c04611cb1a04b554db859ff5a07f`

许可与署名文本快照见 `docs/licenses/`；核实记录见 `docs/09-3D模型调研与获取指引.md`。
