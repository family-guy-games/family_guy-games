# 倒悬街区

第一关由公共选人页面启动，在独立沙箱运行，保留原来的 Canvas 和 `?practice=boss`、`?practice=2` 至 `?practice=6`。本关的 `build.mjs` 负责拼接脚本和转换图片，公共构建脚本负责选关及发布。新关卡请使用 [关卡协作指南](../../docs/关卡协作.md) 中的模板。

| 文件 | 职责 |
| --- | --- |
| src/index.html | 画布、横竖屏和资源初始化 |
| src/battle.js、src/enemies.js、src/boss.js | 战斗、敌人数值、首领 |
| src/hud.js、src/scene.js、src/sound.js | 界面、绘制和音效。输入和角色动作见 ../../engines/side-scroller/ |
| art/ | 图片及声音素材 |

纯爱雏鸡（原摇旗手）使用用户已批准的 V4 三态图集 `art/love-chick.png`。
素材来源、附件 ID、逐图 SHA-256 与裁切记录在 `art/love-chick.json`；只裁切、等比缩放并排图，未重绘。
原图和提示词随 XIONGJI-139 的 `XIONGJI-139-v4-review.zip` 交付，实际模型为 `gpt-image-2`，参考为本关 `fringe.png` / `fury.png`。

`src/love-chick.js` 管理摇旗、冲锋、收招和 V4/V5 绘制。摇旗蓄力 1.4 秒期间，给当前路段已登场且存活的其他小怪提供 50% 攻击加成；多来源不叠加。
停止摇旗即解除该来源的增益，包括已发出但尚未命中的弹丸。蓄力开始锁定朝向，随后以 620 像素/秒冲锋最多 520 像素（受路段边界限制），命中一次后不再重复伤害。
基础伤害为 12，遵循章节与统一难度校准；第一章实伤 10，使用公共受击接口的击退和无敌规则。收招 0.85 秒后重新摇旗，受击或浮空打断并进入收招；力场减速、暂停和重开沿用公共规则。
基础生命 48、原三个出生位置与死亡加速果保留。冲锋使用用户于 2026-12-30 批准的 V5 专用横旗奔跑姿态 `art/love-chick-rush.png`，旗杆随左右朝向指向冲锋方向；待机、摇旗与倒地仍使用 V4 原图。独立宽幅贴图按躯干和脚部位置对齐，保持身体大小与水平旗杆朝向。来源、批准评论、裁切及绘制坐标记录在 `art/love-chick.json`；原始出图与提示词在 `tmp/imagegen/XIONGJI-139/rush-v5/`（仓库根目录）。

专项回归 `check-love-chick.mjs` 由 `qa/check.mjs` 调用，覆盖停旗瞬间取消鼓舞、弹丸、单次命中、跳跃／无敌、30/60/120Hz、打断、死亡掉落、暂停、力场、路段边界和重开。

在 games/lengmian-junman 运行 `npm run preview -- upside-down-street`，打开游戏目录下的 `output/preview/upside-down-street.html` 即可单独试玩。需要 Node.js 20+ 和 cwebp。检查与其他关卡的衔接时，运行 `npm run build` 和 `npm test`。
