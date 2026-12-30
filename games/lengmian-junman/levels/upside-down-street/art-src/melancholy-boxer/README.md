# 忧郁拳手 · V5

XIONGJI-136，2026-12-29。发起人已认可 V4 造型并授权替换原拳套兵，本次修订出拳肩臂连接和倒地尾根。

- `idle.png` 原样沿用已确认的 V4 待机。`v4-generated.png`、`v4-prompt.txt` 保留对应 GPT 原图和提示词。
- `attack.png`、`defeat.png` 为 GPT 局部编辑后的透明姿态。`*-target.png` 是用 V4 透明姿态合成的纯色编辑底图；`*-generated.png`、`*-refined.png` 保留两步生成原图；`*-mask.png` 是局部编辑蒙版，`*-prompt.txt` 是实际提示词。
- 实际调用已授权的 imagegen CLI，模型 `gpt-image-2`、质量 `high`、尺寸 `1536x1024`。每次同时输入本关 `../../art/fringe.png` 和 `../../art/fury.png` 作画风参考；不使用旧拳套兵图或 `boss.png` 画主体。
- 透明度由 imagegen 的 `remove_chroma_key.py --key-color '#ff00ff' --soft-matte --despill（修订图额外用 --auto-key border --transparent-threshold 32 --opaque-threshold 120 处理生成底色漂移）` 本地抠图得到，不是模型原生透明。没有用程序绘制角色。

用 Python + Pillow 执行 `python build-atlas.py`，将三张透明姿态重新打包为 `../../art/melancholy-boxer.png`。每格 768×640，按待机、出拳、被击败排列；足点 (384,600)，站姿高度 540，倒地高度 330。构建脚本只裁边、等比缩放和拼图。

游戏仅 type 0 使用新图集。六怪统一绘制入口 `monsterSprite` 的 `boxer-idle`、`boxer-attack`、`boxer-defeated` 分别读取本图集三个单元格，共用 `monsters.png` 内的 V4 拳手格保留但不再使用。待机／前摇沿用待机图，出拳使用出拳图；受击沿用闪白和击退，死亡使用已躺倒的专用姿态并沿用六怪统一接入后的飞出、落地、烟雾、淡出及销毁时序。名称为“忧郁拳手”，基础生命 54、基础伤害 9、前摇 0.5 秒、移速 116、判定距离 101、4 个出场点及掉落结算沿用原规则。

交付同步主分支 #48 的统一难度配置后，第一章实际生命为 49（54×0.9 取整）、伤害为 7（9×0.8 取整）；这是主线统一校准，不是美术替换另行调参。同步保留工作分支已有两只蓝莓和凶鸡潜地流程，预算补入两只蓝莓、总击杀数仍为 15。

验证入口（在 `games/lengmian-junman`）：

```sh
npm ci --ignore-scripts
npm run build
npm test
node levels/upside-down-street/check-boxer.mjs
npm run dev -- upside-down-street
```

专项检查实际加载离线版与 `/toy/sub/` 资源，核对真实绘制读取的是 V5 对应姿态，验证出拳前摇／伤害、命中和死亡去重、暂停、重开；截图写入 `output/qa/boxer-*.png`。
