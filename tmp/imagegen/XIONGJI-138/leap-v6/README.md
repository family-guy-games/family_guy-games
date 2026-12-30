# XIONGJI-138：飞跃长柄锤与错开握持 V6

用户 2026-12-30 要求飞跃锤柄更长、双手在柄上错开。本次以 V5 为编辑目标，适度加长木柄，把两只手分到近锤头和近柄尾的位置，中间留出可见木柄；双手仍在头部上方，保持后引、屈肘、前倾的下砸蓄力感。

- 使用已授权的 imagegen CLI `edit`、`gpt-image-2`、`high`、1024×1024，均使用 `--no-augment`。实际输入依次为 `art-src/approved/138-flight-v5.png`、`art/fringe.png`、`art/fury.png`，后两张仅作画风参考（路径相对本关目录）。
- `prompt.txt` 与 `generated.png` 是首轮：锤柄过长、下手移到胸前，未采用。`prompt-refined.txt` 与 `generated-refined.png` 是最终采用的第二轮：维持 V5 的锤头方向和双手在头上方的位置，将两手沿柄分开。`record.json` 记录实际模型、提示词、参考图、两次输出、选用情况、体量标尺与 SHA-256。
- `prepare.py` 只进行本地绿底抠图和对比排版，输出 `fly-transparent.png`、运行时 `art-src/approved/138-flight-v6.png`、深浅底全身对比及 `grip-detail.png`。握持细节图使用同一源图裁切矩形和倍率，方便比较柄长与握距；没有程序绘制怪物素材。
- 打包沿用 530 源图像素身体标尺和 x=480 水平锚点。`atlas-check.json` 对本轮起点 `86ea30d` 逐通道核对：仅 `roach-fly` 单元格及元数据改变，其余 33 个单元格 RGBA 和元数据完全一致。
- `capture.mjs` 用真实离线游戏捕获左右朝向的预警、飞跃和落地画面，以及平台状态；`compose.py` 只拼接截图。测试场景把玩家生命设为 1000，以显示飞跃砸地后剩余 979。本次未修改行走、平台飞跃、攻击参数或贴地修正。

从仓库根目录复现：

```bash
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v6/prepare.py
"$HOME/.codex/imagegen-venv/bin/python" games/lengmian-junman/levels/upside-down-street/art-src/pack-approved.py
# 在 games/lengmian-junman 执行 npm run build 后回到仓库根目录：
node tmp/imagegen/XIONGJI-138/leap-v6/capture.mjs
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v6/compose.py
```

验证记录（2026-12-30）：

- 本任务素材提交为 `b4eca94`。合并 `origin/main` 的 `bc868e7` 和关卡分支拳手 V7 更新 `e6d0944` 后，在 `60b69f6` 上执行 `npm ci --ignore-scripts && npm run build && npm test && npm run dev -- upside-down-street`，整条命令退出码 0。
- 完整回归覆盖键盘、横竖屏触控、暂停、重开、首领结算、加载门控、跨关成长、技能与小游戏；小游戏 98429 项检查通过，生成耗时最大 2.04ms，黄金海岸击杀与潜逃流程通过。
- 合入拳手更新前的首轮完整测试曾因小游戏 A6 耗时最大 310.9855ms 超过 50ms 阈值退出；未改代码复跑小游戏与黄金海岸检查通过（小游戏最大 0.89ms）。上述合并后的完整重跑也通过，保留这次性能波动记录。
- `check-dalilang.mjs` 与 `check-monsters.mjs` 已通过；`npm run scope -- upside-down-street` 只指出用户指定的根目录 `tmp/imagegen/XIONGJI-138/leap-v6/`，已逐文件核对为本任务生成记录。
- 完整验证后执行 `node tmp/imagegen/XIONGJI-138/leap-v6/preview-check.mjs`：通过实际选人入口进入最终单关 HTML，确认 V6 飞跃帧、2304×2304 图集完整解码、可操作状态和零页面异常。文件哈希及结果保存在 `preview-check.json`；交付 HTML 由 `npm run dev` 生成，不手改、不提交 `output/`。
