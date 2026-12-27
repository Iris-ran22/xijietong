# 3D 模型与结构数据的许可与署名（LICENSE-3D）

本仓库的**软件代码**采用其原有许可；但以下 **3D 模型与结构数据文件**采用
**Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0）** 许可：
https://creativecommons.org/licenses/by-sa/4.0/

- `public/models/*.glb`（`skull.glb` 颅骨与颌面、`heart.glb` 心脏与大血管根部、`brain.glb` 脑，及后续按系统拆分的模型包）
- `public/models/anatomy-labels.json`（结构名与简介/功能映射）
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

- `tools/build-models.mjs`：从源包拆出 `skull.glb`（颅骨、下颌骨、舌骨、听小骨、恒牙 28 颗、鼻软骨、鼻旁窦与筛小房相关 70 个节点）、`heart.glb`（心腔、瓣膜、乳头肌、冠状血管、大血管根部 34 个节点）、`brain.glb`（端脑、间脑、脑干、小脑、脑室与脑膜 225 个节点），重新以 Draco 压缩写出；
- 由 `anatomy.json` 生成 `public/models/anatomy-labels.json`（按 GLB 节点名建立中文/英文/拉丁/系统/简介/功能映射）；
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
