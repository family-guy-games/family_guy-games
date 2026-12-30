# XIONGJI-138：飞跃砸地蓄力姿态 V5

用户 2026-12-30 要求双手举锤有即将向下砸地的感觉。本次以 V4 为编辑目标，把横举锤柄改为双肘弯曲、锤头后引、头胸朝落点前压。两条手臂仍分别连接左右肩，保持蟑螂身份、肌肉外骨骼、膜翼和腾空双腿。

- 使用已授权的 imagegen CLI `edit`、`gpt-image-2`、`high`、1024×1024，未增强提示词。`prompt.txt` 为实际完整提示词；`record.json` 记录输入角色、参考图路径、参数、输出、身体标尺与 SHA-256。输入依次为 `art-src/approved/138-flight-v4.png`、`art/fringe.png` 和 `art/fury.png`（均相对本关目录）。
- `generated.png` 是未处理的模型原图；`prepare.py` 仅本地绿底抠图并排列对比，生成 `fly-transparent.png`、深浅底预览和运行时源图 `art-src/approved/138-flight-v5.png`。未以程序绘制替代生成素材。
- 打包器按头顶至脚爪 530 源图像素、水平锚点 x=480 调整体量和定位；保留 V4 源图。`atlas-check.json` 记录相对本轮起点 `0bdb05a` 的逐通道核对：仅 `roach-fly` 像素及元数据改变，其余 33 格完全相同。
- `capture.mjs` 在真实离线游戏中捕获左右朝向的预警、腾空蓄力、着地和平台状态。`compose.py` 只拼接截图。`game-states.png` 为实机六宫格；`game-platform.png` 为落台画面。测试场景将玩家生命设为 1000，落地后为 979，便于观察 21 点伤害。
- 本轮未修改行走、平台飞跃、飞跃砸地判定或伤害参数；原先的双脚接触修正和血条避让继续使用。

验证：`npm ci --ignore-scripts`、`npm run build`、`check-dalilang.mjs`、`check-monsters.mjs`、完整 `npm test` 和 `npm run dev -- upside-down-street` 均成功。专项包含左右朝向、普通行走、平台升降、飞跃砸地 21 伤害／躲避／无敌／受击取消／命中去重、力场、暂停、48 组贴地姿态、死亡／掉落／重试、离线版、Toy 子目录及竖屏触控。人工检查深浅底透明边缘、双肩手臂连接、实机体量和血条避让。`npm run scope -- upside-down-street` 仅提示用户指定的根目录 `tmp/imagegen/XIONGJI-138/leap-v5/` 产物，已核对除此以外只改本关目录。

单关 HTML 另经选人进入、加载图集、实际绘制飞跃姿态验证，未出现页面错误，结果见 `preview-check.json`。调试页先显示选人菜单，不沿用完整游戏的 `practice` 自动进关入口。

从仓库根目录复现素材和截图：

```bash
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v5/prepare.py
"$HOME/.codex/imagegen-venv/bin/python" games/lengmian-junman/levels/upside-down-street/art-src/pack-approved.py
# 先在 games/lengmian-junman 执行 npm run build，再回仓库根目录：
node tmp/imagegen/XIONGJI-138/leap-v5/capture.mjs
"$HOME/.codex/imagegen-venv/bin/python" tmp/imagegen/XIONGJI-138/leap-v5/compose.py
```
