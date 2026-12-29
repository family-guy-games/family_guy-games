# 倒悬街区

第一关由公共选人页面启动，在独立沙箱运行，保留原来的 Canvas 和 `?practice=boss`、`?practice=2` 至 `?practice=6`。本关的 `build.mjs` 负责拼接脚本和转换图片，公共构建脚本负责选关及发布。新关卡请使用 [关卡协作指南](../../docs/关卡协作.md) 中的模板。

| 文件 | 职责 |
| --- | --- |
| src/index.html | 画布、横竖屏和资源初始化 |
| src/battle.js、src/enemies.js、src/boss.js | 战斗、敌人数值、首领 |
| src/hud.js、src/scene.js、src/sound.js | 界面、绘制和音效。输入和角色动作见 ../../engines/side-scroller/ |
| art/ | 图片及声音素材 |
| art-src/melancholy-boxer/ | 忧郁拳手 GPT 原图、提示词、透明姿态及图集打包脚本 |
| check-boxer.mjs | 忧郁拳手离线／Toy 子目录素材与战斗表现专项检查 |

在 games/lengmian-junman 运行 `npm run preview -- upside-down-street`，打开游戏目录下的 `output/preview/upside-down-street.html` 即可单独试玩。需要 Node.js 20+ 和 cwebp。检查与其他关卡的衔接时，运行 `npm run build` 和 `npm test`。

忧郁拳手（原拳套兵，type 0）使用独立 `art/melancholy-boxer.png` 三态图集，随本关构建转换为带 hash 的 WebP，并嵌入离线版。旧 `foes.png` 继续提供其他小怪，原拳套兵单元格不再由 type 0 读取。姿态来源、锚点和专项验证见 [素材说明](art-src/melancholy-boxer/README.md)。
