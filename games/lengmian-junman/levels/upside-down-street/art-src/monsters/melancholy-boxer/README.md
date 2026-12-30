# 忧郁拳手 · V7

XIONGJI-136，2026-12-30。发起人已认可 V4 造型并授权替换原拳套兵。V5 修订肩臂连接；V6 统一三态尺度、修正倒地尾根。按“再放大一点”的追加反馈，显示倍率从 1.1 调到 1.2，较 V6 首版再放大约 9%，相对原尺寸累计放大 20%。V7 按出拳肚腩偏小的反馈，局部补回腹部饱满度、下垂和脂肪褶皱；保持已认可的 1.2 倍整体大小。

- `idle.png` 原样沿用已确认的 V4 待机。`idle-generated.png`、`idle-prompt.txt` 保留对应 GPT 原图和提示词。
- `attack.png` 为 V7 出拳腹部修订。历史编辑目标为 V5 精修原图，额外输入 `idle.png` 对齐体型，以及两张 Boss 画风参考。`attack-generated.png`、`attack-mask.png`、`attack-prompt.txt` 保留生成原图、蒙版和实际提示词；`attack-cutout.png` 是生成图抠图结果。`prepare-attack.py` 用 3 像素羽化蒙版将新腹部合成到原透明图 `attack-base.png`，确保编辑区外的头部、手臂、拳套、腿脚及尾巴像素不变。此脚本仅合成模型生成的图像，不绘制或拉伸角色。
- `defeated.png` 原样沿用 V6，由 `defeated-generated.png` 抠图得到：去掉背后向右伸出的旧尾巴，尾根藏在低臀部与大腿之后，尾梢沿地面从脚后方向左露出。保留原来的头部、折叠肚腩、撑地手臂和爪脚。`defeated-mask.png`、`defeated-prompt.txt` 保留该次局部编辑蒙版和实际提示词，历史编辑目标为 V5 倒地精修原图。
- 已清理被替代的 V5 原始出图、精修图、编辑底图、蒙版及旧提示词。`attack-base.png` 仍是 V7 局部合成所需底图，保留；最终生成图、透明姿态、蒙版与提示词继续随源文件维护，早期过程可从 Git 历史追溯。
- 实际调用已授权的 imagegen CLI，模型 `gpt-image-2`、质量 `high`、尺寸 `1536x1024`。每次同时输入本关 `../../../art/fringe.png` 和 `../../../art/fury.png` 作画风参考；不使用旧拳套兵图或 `boss.png` 画主体。
- 透明度由 imagegen 的 `remove_chroma_key.py --key-color '#ff00ff' --soft-matte --despill（修订图额外用 --auto-key border --transparent-threshold 32 --opaque-threshold 120 处理生成底色漂移）` 本地抠图得到，不是模型原生透明。没有用程序绘制角色。
- V6 打包时将倒地源图中 alpha ≤ 24 的残余底色清零，避免极淡的背景杂点撑大裁剪范围；其余边缘保留软透明度。

全部动作和源图哈希见 `manifest.json`；在关卡目录运行 `python3 art-src/rebuild.py` 可统一重建六只怪。以下单怪命令在本目录执行。

用 Python + Pillow 执行 `python prepare-attack.py` 可从保留的抠图结果重新合成 V7 出拳。再执行 `python build-atlas.py`，将三张透明姿态重新打包为 `../../../art/monsters/melancholy-boxer/atlas.png`。每格 1024×704，按待机、出拳、被击败排列；共用足点 (512,656)。构建脚本只裁边、整图等比缩放和拼图。V7 沿用所有参照点与脚点，待机和倒地图集单元格逐像素不变。

V6 不再把站姿和倒地姿态分别硬压到 540 / 330 像素，而是标注原图鼻尖至外侧耳缘的同一段面部距离，统一到 164 图集像素（约等于原待机尺度），因此不会把尾巴或烟雾当成身体尺寸。原图参照点、脚点均写在 `build-atlas.py`；单张姿态整体等比缩放，不能拉伸头或肚腩。身体贴地锚点也使用原图坐标，不再根据包含尾巴的外框宽度计算。倒地应因姿态较低而整体较矮，但面部和肚腩不会一起缩小。

运行时 `boxerDrawScale=1.2` 统一放大三个姿态，血条位置按相同倍率上移并留出头顶空间；实体高度仍为 103，生命、速度、攻击距离、受击范围及结算逻辑不变。图集加宽只为容纳归一化后的姿态，不扩大角色判定。

游戏仅 type 0 使用新图集。六怪统一绘制入口 `monsterSprite` 的 `boxer-idle`、`boxer-attack`、`boxer-defeated` 分别读取本图集三个单元格，每只小怪独立归档，被替代的 V4 拳手格已移除。待机／前摇沿用待机图，出拳使用出拳图；受击沿用闪白和击退，死亡使用已躺倒的专用姿态并沿用六怪统一接入后的飞出、落地、烟雾、淡出及销毁时序。名称为“忧郁拳手”，基础生命 54、基础伤害 9、前摇 0.5 秒、移速 116、判定距离 101、4 个出场点及掉落结算沿用原规则。

交付同步主分支 #48 的统一难度配置后，第一章实际生命为 49（54×0.9 取整）、伤害为 7（9×0.8 取整）；这是主线统一校准，不是美术替换另行调参。同步保留工作分支已有两只蓝莓和凶鸡潜地流程，预算补入两只蓝莓、总击杀数仍为 15。

验证入口（在 `games/lengmian-junman`）：

```sh
npm ci --ignore-scripts
npm run build
npm test
node levels/upside-down-street/check-boxer.mjs
npm run dev -- upside-down-street
```

专项检查实际加载离线版与 `/toy/sub/` 资源，核对真实绘制读取的是独立图集对应姿态，并检查待机、出拳、受击、倒地的实际 Canvas 变换都使用相同的 1.2 倍等比放大；验证出拳前摇／伤害、命中和死亡去重、暂停、重开。截图写入 `output/qa/boxer-*.png`。
