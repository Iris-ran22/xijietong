# 人体结构 · 交互式 3D 图谱（原型）

参考 [humanome.co](https://humanome.co) 的交互形式，用**开源、可商用**的解剖模型做的中文站。

## 资产来源与许可

模型**不来自 humanome**，而是直接使用同款开源根源：

- **Z-Anatomy** — <https://github.com/Z-Anatomy> · 许可证 **CC-BY-SA 4.0**
- 源自 **BodyParts3D**（日本 DBCLS，CC-BY-SA）

### 合规义务（CC-BY-SA）
1. **署名**：网站标注模型来自 Z-Anatomy / BodyParts3D（已在右侧面板）。
2. **相同方式共享**：你对模型的任何修改也须以 CC-BY-SA 开放。

## 已完成
- 从 [Z-Anatomy/Models-of-human-anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) 下载 `Z-Anatomy.zip`（内含 `Startup.blend`，4568 个 mesh）。
- 用 `assets_source/remodel/` 的几何重建管线生成 5 个系统层与皮肤外壳（Draco 压缩 GLB，共约 43 MB），见「几何重建管线」。
- 每个结构保留英文标准解剖名（如 `Left atrium`、`Ascending colon`，`.l/.r` 为左右侧）。
- **全部 1369 个结构已有完整中文数据**（中文名 / 英文名 / 拉丁名 / 所属系统 / 简介 / 功能），见下节。

## 几何重建管线（`assets_source/remodel/`）

首版导出时把每个网格的多材质槽清成了单色，肌腱、关节软骨、韧带的分界全部丢失；三角形分配也失衡（一根视网膜中央动脉
占 20 万面，整根股骨只有约 1900 个顶点）。现在从 `Startup.blend` 重新提取，共五步：

| 步骤 | 做什么 |
|------|--------|
| `s1_extract.py`（Blender） | 保留每个面的组织分区；按管径重新分配血管、神经的管壁精度；提取肌肉起止点、中心线、皮肤分区；补上椎间盘、半月板等软骨连结 |
| `s2_refine.py`（numpy/scipy） | 自适应曲面细分；以起止点为边界条件解拉普拉斯方程得到**肌纤维方向**，再沿纤维追踪流线，得到「沿纤维恒定」的坐标；在血管/神经连通图上求**到心脏/中枢的行程** |
| `s3_bake.py`（Blender Cycles，GPU） | 逐顶点光追烘焙：环境遮蔽、组织厚度、细缝遮蔽；把 250 多块皮肤分区重建成一张完整外壳 |
| `s4_pack.py` | 写 GLB，附加顶点属性 `_AUX` / `_FIB` / `_RUN` 与节点 extras（组织类型） |
| `s5_compress.mjs` | Draco 压缩到 `public/models/` |

```bash
# 除第 1 步外每步都可只跑指定图层；中间产物在 remodel/cache/（约 1 GB，不入库）
"D:/Blender/blender.exe" --factory-startup -b assets_source/Z-Anatomy/Startup.blend --python assets_source/remodel/s1_extract.py
python assets_source/remodel/s2_refine.py muscular
"D:/Blender/blender.exe" --factory-startup -b --python assets_source/remodel/s3_bake.py -- muscular
python assets_source/remodel/s4_pack.py muscular
node assets_source/remodel/s5_compress.mjs muscular
```

肌纤维走向的依据：源模型给出起止点的 137 个结构直接采用；169 个只有一端或只有肌腱分区，据此推定；其余按网格主轴推定
（其中多数是筋膜、滑囊、韧带，本就没有肌纤维）。后两类是合理近似，不是实测数据。

## 渲染引擎（`src/atlas/`）

| 文件 | 内容 |
|------|------|
| `tissue.js` | 源材质名 / 结构名 → 组织类型与底色 |
| `shader.js` | 各组织的程序化微观结构（肌束、胶原束、滋养孔、肺小叶、浆膜血管网…）、次表面散射、心跳与呼吸位移场 |
| `engine.js` | 加载合并、影棚灯光、GPU 拾取、镜头、分区剔除与远景 LOD、后期 |
| `lod.worker.js` | 后台线程生成远景索引 |

微观纹理（毛细血管、肺小叶、滋养孔等）是按组织特征程序化生成的，用于表现质感，不代表具体个体的真实分布。脉搏波与神经
冲动的速度为便于观察放慢过。

改着色器时注意：Windows 上 D3D 编译器会内联展开所有分支，噪声务必走 `uNoise` 纹理。曾用纯算术噪声，首次打开要卡近一分钟，
而且浏览器有着色器缓存，本机第二次打开就看不出来——测冷启动须用全新的浏览器配置目录。

## 专题：吞咽与呼吸（`#swallow`）

左上角切换到「专题：吞咽与呼吸」，或直接打开 `…/#swallow`。讲清楚气道和食道在咽部交叉，
却不会串线的原理。

| 视图 | 内容 |
|------|------|
| 3D（左） | 从原有 GLB 中取出头颈部的骨、软骨、肌肉与内脏结构，正中矢状剖开；喉上提、会厌翻转、软腭上抬、舌根后缩、食管随食团膨出均按时间轴驱动，正在出力的肌肉会发红光 |
| 矢状示意图（中上） | 同一时间轴驱动的简化剖面，气道蓝、食道橙、共用的咽紫 |
| 喉镜俯视（中下） | 从上往下看喉口：会厌盖下、声门合拢、食团经两侧梨状隐窝绕行 |
| 讲解面板（右） | 四个时期的说明、八道防线指示灯（点击跳到对应时刻并高亮 3D 结构）、结构隔离、神经控制、临床联系 |

情景可切换为「防线失灵：误吸」：反射迟到、会厌翻转不全，一小块食物落入喉前庭后被咳出。

代码在 `src/swallow/`：`timeline.js` 是唯一的状态源（`sample(t)` 返回该时刻所有结构的状态），
`Neck3D.jsx`、`Sagittal.jsx`、`Laryngoscope.jsx` 只负责按状态绘制，讲解文字在 `content.js` 和
`timeline.js` 中。源模型没有骨骼绑定，动作用刚体变换和逐顶点位移实现，幅度取文献常用值（喉上移约
2 cm、前移约 1 cm）。声带、环咽肌环、食团、气流是补充绘制的，模型里没有对应网格。

## 结构数据

数据表在 `src/anatomy.json`，由 `assets_source/build_labels.py` 生成，覆盖 5 个 GLB 中全部
1369 个结构（对应 2366 个 mesh，含左右侧）。字段：

| 字段 | 含义 | 覆盖 |
|------|------|------|
| `zh` | 中文名 | 1369 / 1369 |
| `en` | 英文名 | 1369 / 1369 |
| `la` | 拉丁名 | 1317 / 1369 |
| `sys` | 所属系统 | 1369 / 1369 |
| `intro` | 简介（位置、形态、起止） | 1369 / 1369 |
| `func` | 功能（作用、临床要点） | 1369 / 1369 |
| `wd` | Wikidata 条目号，供逐条核对 | 1112 / 1369 |

### 数据来源

| 内容 | 来源 |
|------|------|
| 拉丁名、英文名 | [Terminologia Anatomica 第2版](https://ifaa.unifr.ch/Public/EntryPage/ViewTA2Part1.html)（FIPAT/IFAA 2019，CC BY-ND 4.0），词表随仓库存于 `assets_source/TA2.csv` |
| 中文名 | 全国科学技术名词审定委员会《人体解剖学名词》第二版，可在[术语在线](https://www.termonline.cn/)逐条检索 |
| 简介、功能 | 人民卫生出版社《系统解剖学》第9版；[Kenhub 中文版](https://www.kenhub.cn/)、[IMAIOS e-Anatomy 中文版](https://www.imaios.com/cn/e-anatomy) 补充临床要点 |
| 逐条核对链接 | [Wikidata](https://www.wikidata.org/wiki/Property:P7173)，经 TA2 ID（属性 P7173）关联 |

网页右侧面板底部的「查看全部数据来源」可展开同一份清单；选中结构后，卡片内会给出该结构自己的
Wikidata 链接。

### 名字匹配的坑（改模型前必读）

three.js 的 `GLTFLoader` 加载时会调用 `PropertyBinding.sanitizeNodeName()`，**把空格换成
下划线并删掉 `[ ] . : /`**。所以 GLB 文件里的名字和运行时拿到的 `mesh.name` 并不一样：

| GLB 文件里 | 运行时 |
|-----------|--------|
| `Pectoral fascia.l.001` | `Pectoral_fascial001` |
| `Vertebra T7.001` | `Vertebra_T7001` |

点被删掉后，侧别与编号后缀糊在词尾，无法用正则可靠切开——`Vertebra_T7001` 若贪婪剥掉
结尾数字会得到 `Vertebra_T`，把 7 也丢了。`src/labels.js` 的做法是把各种候选切分逐个拿去
词典里试，命中即止。

极少数名字有多种都能命中词典的切法（`vertebra_t1001` 既可切成 `t1`+`001`，也可切成
`t10`+`01`），这类靠字符串无法判定。构建脚本会依据**未经 sanitize 的原始名**把它们导出到
`src/mesh-overrides.json`（目前 4 条，全是 T1 与 T10/T11/T12 之争），运行时优先查这张表。
歧义与否由数据本身决定，换模型重跑即可，不依赖前端用哪种试探顺序。

### 重新生成数据表
```bash
python assets_source/build_labels.py
```
脚本直接读 `public/models/*.glb` 里的 mesh 名，与 `assets_source/terms/*.py` 中逐条编写的词条
对表，把 TA2 拉丁名与 Wikidata 条目号并进来，生成 `src/anatomy.json` 与 `src/mesh-overrides.json`，
最后打印覆盖率、未覆盖清单与歧义表。新增/替换模型后重跑即可看出还缺哪些结构。

## 运行
```bash
npm install
npm run dev   # http://localhost:5173
```

## 交互
- 拖拽旋转、滚轮缩放；悬停浮出名牌，点击选中，双击推近，`Esc` 或点击空白处取消
- 右上检索框（快捷键 `/`）可用中文、英文、拉丁名查找；目标被遮住时会自动在外层组织上开一个圆窗
- 左栏切换系统，悬停一行可「只看」该系统；色标与标本实际着色一致，兼作图例
- 底部滑块移动剥离面，逐层揭开肌肉；另可开关皮肤轮廓、筋膜与包膜、心跳与呼吸

## 界面约定（`src/styles.css`、`src/ui.jsx`）
- 临床影像工作站风格：浅冷灰舞台、白色浮层，唯一强调色是医疗青 `#007c86`。红、蓝、黄已被动脉、静脉、神经占用，界面不要再用
- 影像标记都有实际含义：身高标尺与图注里的高/宽/深取自模型（米制 1:1，尺寸为轴对齐外框）；方位指示随镜头转动；心电波形是**模拟**的，
  相位与心房、心室收缩动画同步，不是真实数据
- 选中时其余结构褪成石膏灰而不是压黑。场景按透明底渲染，由 `FinalShader` 做色调映射后再合成到浅色背景，不要把背景直接画进场景
- 西文与数字用 IBM Plex Sans（OFL 许可，自托管），中文用系统字体

## 重新导出其它图层（首版脚本，不含组织分区）
> 注意：293MB 的 `Startup.blend` 超过 GitHub 单文件上限，未纳入仓库。先从
> [Z-Anatomy/Models-of-human-anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy)
> 下载 `Z-Anatomy.zip` 解压到 `assets_source/Z-Anatomy/` 即可。

源文件在 `assets_source/`。Blender 路径按你机器为 `D:\Blender\blender.exe`。
```bash
# 顶层集合名见下；把集合名和输出文件名替换即可
"D:/Blender/blender.exe" -b assets_source/Z-Anatomy/Startup.blend \
  --python assets_source/export_glb.py -- "3: Joints" public/models/joints.glb
```
Startup.blend 的顶层集合：
`1: Skeletal system` / `2: Muscular insertions` / `3: Joints` / `4: Muscular system` /
`5: Cardiovascular system` / `6: Lymphoid organs` / `7: Nervous system & Sense organs` /
`8: Visceral systems` / `9: Regions of human body`

## 下一步可扩展
- 把 `anatomy.json` 拆成按系统的分包，做动态 import 减小首屏体积
- 病症信息接入（humanome 那 8000+ 条来自外部医学库，可自行接开放数据源）
