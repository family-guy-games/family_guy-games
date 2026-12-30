# 大力螂 · 已确认 V3

来源为 XIONGJI-138 的 `XIONGJI-138-v3-review.zip`，附件 ID `01a2c160-d89f-7396-90ea-05e42202f980`。发起人在 2026-12-29 评论 `01a2c1d5-64db-7db8-9494-4916e6f4599a` 确认 V3 并要求替换原重锤精英。

`pose-1.png` 至 `pose-4.png` 是获确认的待机、砸地、飞跃、倒地透明 PNG，逐文件 SHA-256 与交付包 `manifest.json` 一致。`generated.png`、`prompt.txt`、`edit-target.png` 保留该轮 GPT 原图、提示词及上一轮身份输入。原包 manifest 中的 “not integrated” 是当时样稿状态，不代表本次接入结果。

实际生成模型为 gpt-image-2，high；画风参考为本关 `art/fringe.png` 和 `art/fury.png`，参考 SHA-256 见 manifest。透明底由本地色键去除得到；本次接入没有再次调用图像模型或重绘角色。

`pack.py` 用 Pillow 裁掉透明外边距，保持像素尺寸，把四张 PNG 放入独立 `art/dalilang.png`，不修改 `art/foes.png`。运行 `python3 art-src/dalilang-v3/pack.py`（本关目录）可重建图集；脚本输出 `src/scene.js` 的帧边界与脚底锚点。运行时统一按待机有效高度 661 像素缩放，飞跃保持膜翼完整，砸地贴图与原橙色震地反馈共用一次攻击结算。

统一交付由父任务 XIONGJI-135 负责：其 `f9a1a27` 已包含六只怪物及大力螂 V3 的统一图集与飞跃实现。发起人在父任务评论 `01a2c206-f40f-7498-91f4-4313012c25e7` 明确要求一并采用 main 新难度值，第一轮大力螂将按 `eliteHp=0.95`、`damage=0.8` 校准为 125 生命、14 伤害。本分支 `679b91f` 是独立图集与专项验证版本，完整测试基线为 main `0a4053e`（132／18）；保留作回归对照，不应将两套图集和飞跃状态机直接叠加到父任务统一实现。

2026-12-30 贴地修正采用远端 `a89c0aa` 的六怪统一实现。运行时使用 `art/monsters.png`、`src/monster-atlas.js` 和 `tickRoachFlight`；本目录及独立 `art/dalilang.png` 仅保留来源档案，不再由构建加载。当前接地点与重建入口见上级 `art-src/README.md`，专项检查已更新为统一难度与统一图集。
