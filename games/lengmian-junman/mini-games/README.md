# 小游戏插件 · 设计思路与接入逻辑

有已发布的小游戏时，挑战失败后可获得一次翻盘机会：在失败界面玩一款小游戏，通关后选一项强化，自动返回当前战斗节点。
本文记录**为什么这样设计**（思路）以及**宿主如何与小游戏对接**（接入逻辑）。操作细则与协作规范见[小游戏插件](../docs/关卡协作.md#小游戏插件)；单款小游戏的设计见各自目录（如[翻滚方阵](roll-blocks/DESIGN.md)）。

## 一、设计思路

### 要解决的问题

- 打不过首领时只能反复重开同一关，缺少翻盘手段，重复挫败感强。
- 新玩法不应绑进关卡脚本：小游戏玩法和横版关卡引擎没有关系，也不该受关卡沙箱接口约束。

### 定下的几条原则

| 原则 | 决定 | 原因 |
| --- | --- | --- |
| 只出现在失败之后 | 入口只在失败界面「玩小游戏变强」，不做主菜单/战斗内入口 | 它是失败后的补偿，不是新的主玩法；避免绕过关卡 |
| 每次失败 1 次机会 | 这个机会只存内存（`miniChance`），不写存档 | 防止囤积与刷取；刷新即清，重新挑战再次失败后重新给 |
| 机会在选完奖励才消耗 | 小游戏里失败、退出、崩溃都不消耗，可以重玩；选完强化才 `miniChance=false` | 不惩罚"玩不好"，只结算真正的收益 |
| 奖励复用强化的同一条路 | 通关后弹出与关卡通关相同的三选一（强攻/体魄/专注），走 `Adventure.grant` | 不新增一套货币或数值；强化可叠加，跨关保留 |
| 奖励不推进进度 | `grant` 只写 `run.boons` 和生命（死亡后 25，体魄 50），不动 `pending / completed / done`，不记已完成关卡 | 不跳关、不重复领奖、不破坏结算门槛 |
| 小游戏是纯玩法页 | 不注入 `Adventure` 和本轮存档，只通过一条消息回报结果 | 玩法与主流程解耦，小游戏可以完全独立实现和测试 |
| 集成做重一点、小游戏做轻一点 | 每款小游戏就是 `mini-games/<id>/` 下的一个自包含 `index.html` | 不依赖构建、不共享运行时，谁都能单独写一款 |
| 练习与开发预览不占正式存档 | `practice` 不提供入口；开发预览可试玩但不写存档 | 调试不污染正式进度 |

## 二、接入逻辑

### 一次完整流程

```text
关卡内失败 → 自带失败页调用 openMini(背景图, 复活回调)，普通模板发送 lose
        ↓（非练习）
   miniChance = true，显示失败界面
        ↓ 点「玩小游戏变强」
   1 款 → 直接进入 ；多款 → 「选择小游戏」页（按 order 排，标题取 mini.json 的 title）
        ↓ playMini(item)
   需要时先加载 ./mini-<id>.<hash>.js（window.registerMiniGame(id, html)）
        ↓ iframe sandbox="allow-scripts" srcdoc=<index.html>
   小游戏页面（唯一出口：parent.postMessage({type}, '*')）
        ↓ win                  ↓ lose / exit / error（页面自己上报）
   miniReward()          回到失败界面，miniChance 仍在
        ↓ 三选一强化（pickUpgrade）
   Adventure.grant(run, id, remainingHp) → 追加强化，失败时的生命加 25，选体魄加 50
   存档后清空机会，恢复原战斗。未提供复活回调的关卡调用 play() 重开
```

要点（`platform/host.js`）：

- **入口**：`failure()` 只有在 `miniChance && minis.length` 时加「玩小游戏变强」按钮，排在「重试本关」之后。
- **机会**：`miniChance` 是宿主内存变量。关卡发送 `mini` 或 `lose` 时置为 `true`（练习除外），复活或重试时清零。
- **加载**：`playMini()` 用 `srcdoc` 建 iframe，`sandbox="allow-scripts"`；只有 `published: true` 的小游戏才进宿主列表，未内联的才去加载 `mini-<id>.<hash>.js`（离线版、内联版已注册，直接进）。
- **接收**：宿主 `addEventListener('message')` 只接受 `e.source === frame.contentWindow` 的消息；`mini` 状态下只认 `win / lose / exit / error`，其余忽略。
- **结算**：`win → miniReward()` 显示「小游戏通关 · 选择一项强化」，选完调 `Adventure.grant(run, id, remainingHp)`（`core/adventure.js`），写存档后恢复关卡。`grant` 不检查 `pending/done`，也不写 `completed`，因此不会推进关卡。
- **放弃**：任意时刻 `lose / exit / error` 回到「挑战失败」界面，机会仍可再次「玩小游戏变强」；「重试本关」也会清掉机会。`error` 由页面自己用全局错误处理上报（见翻滚方阵）。
- **练习与预览**：`?practice=` 走独立的 `play()`，`lose` 不给机会；开发预览可试玩小游戏（`lose` 同样给机会），但预览、练习、无存储时 `save()` 直接跳过写盘。

### 关卡内的失败画面与角色贴图

倒悬街区和胡萝卜营救保留各自的重试与重战按钮。失败时，点「玩小游戏变强」或按 G 会调用 `openMini`，通过 `mini` 消息直接打开小游戏。宿主隐藏原关卡，小游戏失败或退出后可再次尝试。领奖后宿主只向原关卡发送 `revive` 和更新后的冒险状态，关卡执行一次复活回调。普通模板通过 `lose` 结束关卡，领奖后重开本关。

宿主把页面中的 `/* mini-skin */null` 替换为角色名称、全身贴图、关卡代号和场景图。每名角色的 `characters/<id>/sticker.webp` 从设定原图裁出，保留全身与配饰。各个可见面都铺满角色全身图。连续格子共用一张主图，边缘用半透明的重叠贴图补齐。场景图来自街区的天空或农场原图，离线版使用内嵌资源。独立打开小游戏时无冒险上下文，沿用默认紫色背景与纯色方块。

### 谁能写什么

| 数据 | 存放 | 小游戏能改吗 | 说明 |
| --- | --- | --- | --- |
| `run.boons`（强化） | `run` | 不能 | 只在宿主 `pickUpgrade` 选中后由 `Adventure.grant` 追加 |
| 生命 `run.hp` | `run` | 不能 | 战斗死亡从 0 计算，投喂失败从剩余生命计算。加 25 点，选体魄加 50 点，最多回到生命上限 |
| `pending / completed / done` | `run` | 不能 | 小游戏路径完全不碰，奖励后才 `miniChance=false` |
| `miniChance`（剩余机会） | 宿主内存 | 不能 | 不写存档，刷新即清 |
| 小游戏自己的分数 / 进度 | 页面内 | 是 | 每次重新加载页面，不跨局保留 |

### 小游戏与宿主的边界

- iframe 是 `srcdoc` + `sandbox="allow-scripts"`：没有同源，没有 `localStorage`，拿不到宿主的 `Adventure` 和存档，也不能改宿主页面。
- 页面必须是**自包含完整 HTML**（`<html>`…`</html>`，不引外链字体/图片/脚本/网络资源），因为它在离线版和 zip 里是内联字符串，断网也要能跑。
- 只通过 `parent.postMessage({type}, '*')` 上报 `win`、`lose`、`exit`，且只能报一次；`window.miniGame = {win, lose, exit}` 是同一条出口，供页面按钮和自动化调用。
- 页面自己写清按键和触控操作；横屏触控与竖屏旋转都要能玩，处理触控取消（见[翻滚方阵](roll-blocks/index.html)）。
- 随机生成玩法的，把生成器放在无 DOM 的内联 `<script id="core">`，并在 `window.miniGame.debug` 暴露 `setSeed(n)` / `snapshot()`，才能不开浏览器也能测试生成与最短路（见[翻滚方阵](roll-blocks/index.html)、[翻滚方阵方案](roll-blocks/DESIGN.md)）。
- 独立调试：直接打开 `mini-games/<id>/index.html`；固定关卡、种子复现等本地能力放同目录的 `playtest.html` 之类文件（宿主只打包 `index.html`，其他文件不进包）。

## 三、目录约定与打包

```text
mini-games/
├── README.md          # 本文
└── roll-blocks/       # 翻滚方阵（随机生成，已启用）
    ├── mini.json
    ├── index.html     # 会被打包
    ├── playtest.html  # 只给本地试玩，不打包
    └── DESIGN.md      # 单款设计
```

- 目录名即小游戏 ID：`^[a-z][a-z0-9-]{0,39}$`。
- `mini.json`：`title`（非空字符串，显示在按钮与标题）、`published`（布尔，`true` 才进宿主）、`order`（非负整数，小的在前）。
- 打包链（`platform/levels.mjs` → `build.mjs`）：
  1. `packMiniGame` 读 `mini.json` + `index.html`，产出 `window.registerMiniGame(id, html)` 字符串与内容哈希文件名 `mini-<id>.<hash>.js`；
  2. `miniCatalog()` 发现目录并按 `order` 排序；`launcher()` 只把 `published: true` 的 `{id,title,file}` 交给宿主，离线版把已发布 bundle 内联；
  3. `build.mjs` 把已发布 bundle 写进 `output/web/`，生成在线版、离线版与 zip，并清理旧哈希文件。
- Pages 预览：`.github/level_preview.py` 拷贝 `mini-games/`；分支预览只提供自己的关卡，主线预览用主线构建。
- 自动验收：`qa/mini-games.mjs` 接进 `npm test`，用浏览器走完整链路：失败 → 玩小游戏 → 通关 → 三选一 → `run.boons` 与生命变化 → 机会消耗；退出不消耗机会；以及每款已发布小游戏的回归。

## 四、新增一款小游戏的清单

1. 新建 `mini-games/<id>/`，写 `mini.json`（先 `published: false`，做完再改 `true`）与 `index.html`。
2. 页面内：写清操作说明；键盘 + 横屏触控 + 竖屏旋转都能玩；唯一出口 `parent.postMessage({type:'win'|'lose'|'exit'}, '*')` 只报一次；`window.miniGame` 提供同名方法。
3. 自包含，无外链；随机内容放 `<script id="core">` 并暴露 `window.miniGame.debug`（`setSeed` / `snapshot`）。
4. 本地验收：单独打开 `index.html` 试玩；`npm run build` 后在失败界面走一遍「玩小游戏变强」；`npm test`。
5. 验收测试放 `qa/` 并接进 `npm test`；把 `published` 改为 `true` 后同步宿主测试（多款小游戏时会出现「选择小游戏」页，见[小游戏插件](../docs/关卡协作.md#小游戏插件)）。
