# XIONGJI-138：飞跃砸地与双臂修正

用户 2026-12-30 要求保留普通行走、支持登台飞跃、新增更高伤害的飞跃砸地，并修正飞跃时两臂位于同侧的问题。

- 图像：imagegen CLI `edit`，`gpt-image-2`，`high`，1024×1024。以已确认 V3 飞跃图为编辑目标，`fringe.png`、`fury.png` 为画风参考。完整提示词在 `prompt.txt`，参数、参考与输出路径在 `record.json`。
- `generated.png` 为生成原图；`prepare.py` 做本地绿底抠图，产出 `fly-transparent.png`、深浅底对比和运行时源图 `art-src/approved/138-flight-v4.png`。其他三张大力螂姿态保留原图与接地修正。
- `capture.mjs` 在真实离线游戏中运行锁定落点、腾空和砸地流程，捕获左右朝向及登台画面；`compose.py` 只拼接截图，不绘制游戏素材。截图使用隔离的第三路段测试场景，玩家生命设为 1000 以直观核对单次损失 21 点。
- `game-states.png` 是实机六宫格，`game-platform.png` 是落台效果。`XIONGJI-138-flight-v4-source.zip` 附原图、透明图、深浅底对比、提示词、参考图和抠图脚本。

实际规则、第一章普通难度伤害及触发条件见本关 `README.md`。登台飞跃不造成伤害；同层飞跃砸地有 0.6 秒固定落点预警，命中为普通砸地的 1.5 倍（14 → 21）。受击会取消飞跃砸地，着地只结算一次，原普通砸地与必掉生命果不变。

图集逐通道比对确认：除 `roach-fly` 单元格与其定位信息以外，其余 33 个单元格的 RGBA 像素和帧信息完全一致。专项覆盖步行、两处高台、垂直登台／下台、走出平台、左右朝向的伤害／躲避／无敌／受击取消／命中去重、暂停／力场、48 组双脚接触、死亡／掉落／重试，以及离线包、Toy 子目录和竖屏触控。

从仓库根目录复现图像与截图：

```bash
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v4/prepare.py
"$HOME/.codex/imagegen-venv/bin/python" games/lengmian-junman/levels/upside-down-street/art-src/pack-approved.py
# 在游戏目录执行 npm run build 后：
node tmp/imagegen/XIONGJI-138/leap-v4/capture.mjs
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v4/compose.py
```
