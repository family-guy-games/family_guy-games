# 倒悬街区

第一关由公共选人页面启动，在独立沙箱运行，保留原来的 Canvas 和 `?practice=boss`、`?practice=2` 至 `?practice=6`。本关的 `build.mjs` 负责拼接脚本和转换图片，公共构建脚本负责选关及发布。新关卡请使用 [关卡协作指南](../../docs/关卡协作.md) 中的模板。

| 文件 | 职责 |
| --- | --- |
| src/index.html | 画布、横竖屏和资源初始化 |
| src/battle.js、src/enemies.js、src/boss.js | 战斗、敌人数值、首领 |
| src/hud.js、src/scene.js、src/sound.js | 界面、绘制和音效。输入和角色动作见 ../../engines/side-scroller/ |
| art/ | 图片及声音素材 |

在 games/lengmian-junman 运行 `npm run preview -- upside-down-street`，打开游戏目录下的 `output/preview/upside-down-street.html` 即可单独试玩。需要 Node.js 20+ 和 cwebp。检查与其他关卡的衔接时，运行 `npm run build` 和 `npm test`。

## 大力螂（原重锤精英）

使用发起人确认的 V3 待机、砸地、展翼飞跃和倒地姿态，独立图集为 `art/dalilang.png`；原图、提示词、模型与确认记录在 `art-src/dalilang-v3/`，可用其中的 `pack.py` 重建图集。

保留生命 132、伤害 18、攻击距离 192、前摇 0.9 秒、地面移速 88、出场位置和必掉生命果。距离玩家 252–620 时可短暂蓄势后飞跃接近；飞跃本身不造成伤害，落地后仍按原前摇砸地。起跳与飞行可被打断，空中受击沿用重力落地；暂停冻结状态，死亡和重试清除飞跃。

构建后运行 `node levels/upside-down-street/check-dalilang.mjs`，检查飞跃、暂停、受击落地、攻击范围与单次伤害、击杀与掉落去重、死亡和重试，以及离线包、Toy 子目录和竖屏触控。游戏内截图写入 `output/qa/dalilang/`。
