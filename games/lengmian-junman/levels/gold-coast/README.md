# 黄金海岸俱乐部

`gold-coast` 是正式冒险第四关，继承热量城结算后的角色、生命、经验及强化。进入游戏目录执行 `npm run dev -- gold-coast`，用浏览器打开 `output/preview/gold-coast.html`。预览不写冒险存档。

| 大撒币 · 跟着绿色空隙移动 | 先潜为敬 · 特写出现就可以追击 |
| --- | --- |
| ![冷面俊男躲过第一波金币雨](docs/coin-dodge.webp) | ![金满贯发动先潜为敬，冷面俊男在池边追击](docs/last-chance.webp) |

## 玩法

- 四段赛场依次为金冠球场、飞金跑道、云端擂台和冠军码头。分别有 3、3、4、4 名对手，共 14 名。每段清场后，向右越过断桥。第三段有一名球童在高台上。
- 钞票球童发球，金币拳手近身挥拳，金条飞人沿地面冲刺。按住 J 普攻，在橙色乒乓球进入攻击范围时把它打回发球者。用空格跳过冲刺，也可二段跳上悬台。
- 前三段主路中间各藏一块宽 148 像素的暗板。角色横坐标进入时立即塌陷，跳过也会触发。可以在跌落时二段跳自救，落坑扣 12 点生命并回到入坑的一侧。整关重试后恢复。路段之间的断桥仍需另外起跳。
- 金冠球场有垂直落下的羽毛球（12 伤害），飞金跑道有伸缩金刺（10 伤害），云端擂台两种都有。留意红圈和落球箭头，走出预警区或跳过地刺。清场后机关停止，暗坑保留。
- 角色技能、按键、触屏区域和暂停菜单沿用第一关。正式冒险倒地后按 Enter 整关重试，恢复入关检查点并清空本关临时卡；开发调试可直接重战金满贯。倒地时可按 G 或点击「玩小游戏变强」，与前三关共享本轮 5 次复活次数；普通战斗原地满血复活，首领战重开第一形态，保留小怪击杀、已获强化与本关临时卡，获得 2 秒无敌。复活次数用完后只能整关重试，不可免费重战首领。

### 海克斯和重开

- 三名金条飞人和云端擂台的金币拳手是精英，必掉海克斯发球和生命果，并有 20% 概率掉重抽骰。其余十名对手各有 16% 概率掉发球，钞票球童还会以 12% 概率掉能量果。首领换装时掉大生命果。
- 「外卖送到」可以扩大果子和发球的拾取范围。带满四张临时卡后仍可拾取，下次选牌时决定替换哪张，也可以放弃。
- 暂停后点「从头开始」或在首领战前倒地再试，宿主会清空临时卡与待选发球。入关生命、经验、永久卡、幸运、重抽骰余量和此前的首领结局保留。公开开发预览也可以一步重开。

### 金满贯的两种形态

运动装有 1320 点生命，打空后用 1.3 秒跑到泳池边换潜水服。换装期间可以追到池边，第一条血的溢出伤害不会带进第二条。潜水服的生命上限比运动装高 10%，共 1452 点。金满贯会交替使用「财富泡沫」和「大撒币」。两种形态每完成一整组招式都有 50% 概率喘气 1.06 秒，没喘气时经过短暂准备直接出下一招。

运动装近身时交替插入两种拍击，两组近战之间至少穿插一次常规招式。原有技能的基础伤害乘 1.5 后四舍五入，近战每拍固定为 20。下表列出减伤前的单次伤害。

| 招式 | 规律与应对 |
| --- | --- |
| 羽拍低扫（20） | 亮出地面箭头，0.5 秒后用羽毛球拍扫过前方，起跳躲避。 |
| 快拍二连（20 × 2） | 乒乓球拍连续两次正手击打，每拍前摇 0.5 秒。第二拍重新瞄准并垫步，两拍的命中判定相隔 1.2 秒。 |
| 乒乓三连发（15） | 连发三球，靠近时按普攻打回。 |
| 连环扣杀（26） | 通常扣两次。每一段都会重新瞄准，等地面的红圈锁定再跑开或跳起。首领在空中无敌。 |
| 折返冲刺（21） | 先横穿赛场，再反向冲回。看地面箭头起跳，每趟最多受一次伤。第一条血低于 60% 时，扣杀和冲刺各有 35% 概率追加第三段。 |
| 大撒币（20） | 两波火焰金币，每波 24 枚。两列绿色空隙会在第二波平移，跟着走可以无伤躲过。此时可以从首领身前穿过。每波最多受一次伤。 |
| 回旋钞（18） | 飞钞先平飞，停顿后贴地折返。留意落地时机，躲完去程再看回程。 |
| 财富泡沫（14 / 18） | 四连发，透明泡和金币泡交替。按普攻戳破，金色泡泡还能把金币打回去，基础伤害 26。转入「大撒币」时残余气泡消散，已经打回的金币保留。 |

第二条血剩最后两格时，金满贯发动 **「先潜为敬！」**，画面提示 **「他要逃跑！快阻止他」**。血条共十格，两格占当前上限的 20%，向下取整为 290 点。触发这一招的攻击最多打到两格，场上弹幕清空。建议提前攒满能量，特写出现就开大，3.6 秒内打空剩余生命即可击杀。暂停会冻结倒计时，力场、眩晕和命中停顿不会延长它。时间耗尽则金满贯跳水潜逃。

## 结算与后续彩蛋

| 结果 | 击杀 | 本关经验 | 后续关卡读取 `level.run.bossEscaped?.['gold-coast']` |
| --- | ---: | ---: | --- |
| 及时击杀 | 15 | 150 | `false` |
| 潜水逃跑 | 14 | 140 | `true` |
| 旧档或尚未记录 | — | — | `undefined` |

两条路线都通关。触发彩蛋时用 `level.run.bossEscaped?.['gold-coast'] === true`。本关和首关一样通过横版引擎累计击杀，结局动画结束时调用 `send('win', kills, hero.hp, bossEscaped)`。普通模板可以使用 `level.win({bossEscaped})`。宿主只按当前关卡的 ID 保存，领取奖励及刷新后仍可读取。新冒险从空记录开始。

## 素材与动作

本关依赖横版共享执行器 `engines/side-scroller/player.js`。冷面俊男使用第一关的原始 16 帧动作、帧框和脚底锚点，[hero.webp](assets/hero.webp) 与第一关打包图集相同。[qiao.webp](assets/qiao.webp) 和 [xiao.webp](assets/xiao.webp) 采用项目已有的翘不惹、萧承煦图集。麦给使用公共角色库。新关运行时通过自身资源包和共享角色库加载，不依赖其他关卡的文件路径。

### 内置生图提示词组

以下为按成品整理的中文提示词。以第一关对应类型的原画为风格参考，保留粗墨线、清晰的剪影、明亮的赛璐璐上色和夸张的运动姿态。画面不含文字、标识、技能栏或血条。除全景背景外，各张图使用透明底，动作分格留白，角色全身入画。成品均转为 WebP。

| 文件 | 画面与动作 |
| --- | --- |
| [champion.webp](assets/champion.webp) | 以第一关主角和敌人图集为画风参考。原创俱乐部主席金满贯，清瘦修长、银白背头、绿色窄墨镜、自信露齿笑、金牌项链、金表、白绿镶金运动套装和球鞋。三列两行，站姿、乒乓发球准备、正手击球、跳起举羽毛球拍、挥拍扣杀、低身起跑。 |
| [run.webp](assets/run.webp) | 保持金满贯的发型、脸、体型、服装和配饰。三列两行，连续四个左右交替的短跑步态、力竭弯腰、受击仰身。 |
| [dive.webp](assets/dive.webp) | 同一人物穿贴身深蓝金边潜水服，背带固定气瓶，黄色脚蹼，保留银发、绿镜和金牌。三列两行，扶镜、屈膝、前倾准备、伸臂平跃、头朝下入水、仰面摔倒。 |
| [crew.webp](assets/crew.webp) | 参考第一关怪物图集，画三种黑脸亮眼的小怪。钞票折成球帽的球童手持红球拍，金币堆成头盔的拳手套着红拳套，金条头盔的短跑选手戴紫围巾。上排待机，下排对应挥拍、挥拳和起跑。 |
| [gilded.webp](assets/gilded.webp) | 参考第一关远景，3 比 1 横向海岸全景。紫色星空和金粉夕阳，左侧是刻有交叉球拍与皇冠的巨型金币行星，右侧是漂浮的私人球场、豪宅和瀑布，低处为海湾城市。中下部留出战斗空间。 |
| [deck.webp](assets/deck.webp) | 参考第一关道路图集。上下两条分开的横版地形，绿色网球场主路与悬浮短平台，金属包边、白石、翡翠灯带、运动徽记，平直落脚面。 |
| [pool.webp](assets/pool.webp) | 与球场图集统一构造和视角。上排红色短跑赛道，下排白石镶金的泳池岸台，右侧金色扶梯、清澈的蓝色水面及玻璃池壁。 |
| [spikes.webp](assets/spikes.webp) | 内置生图生成透明地刺，四枚红尖金刺嵌在带金色铆钉和警示纹的深绿色底座上。正侧视角，粗墨线和赛璐璐高光。 |
| [supplies.webp](assets/supplies.webp) | 与球童的材质和线条一致，三列两行的独立小道具。橙色乒乓球、白羽毛球、金币、绿钞、金奖杯、跳水激起的蓝白水花。 |
| [jackpot.webp](assets/jackpot.webp) | 以本关运动装和潜水服为参考，上排掏钱袋、扬金币、挥钞票，下排吹气泡、潜水服撒币、扶膝喘气。 |
| [loot.webp](assets/loot.webp) | 以本关道具为参考，金币气泡、普通气泡、破裂水花、火焰金币、三叶回旋钞、金币落地碎光。 |

## 合入前专项检查

在 `games/lengmian-junman` 中安装项目开发依赖并准备 Chrome。提交前单独执行下面的命令，脚本会自动生成当前源码的预览。退出码为 0 且打印 `gold-coast OK` 表示检查通过。正式版 `npm test` 包含此检查；也可独立运行，无需预先构建第一关。

```sh
node levels/gold-coast/check.mjs
```

加上第一关做界面对照时，需要可执行的 `cwebp`。

```sh
node levels/gold-coast/check.mjs --compare-ui
```

脚本先打开离线预览，再通过本机服务器从 Toy 子目录加载关卡和下一关。测试截图保存在 `output/screenshots/gold-coast/`。

- 键盘、横竖屏触控、触点取消、暂停与失败重试。可选的第一关对照检查主角 16 帧、HUD、暂停菜单和触控热区，排除关名、序号与关卡专属提示。
- 普通和精英掉落边界、拾取增益、第五张换卡、重抽后重开、未选卡重开和刷新，分别核对沙盒状态与宿主存档。
- 用四人普攻和麦给连刺分别击杀四名精英和两名同类型普通拳手。固定随机数为 0.18 和 0.95，核对发球、生命果、骰子和重复碰撞时的击杀计数。
- 暗板走入、反向回位、空中触发、跨坑掉落物、伸缩地刺和落球的命中、暂停与躲避。
- 近战前摇与二连判定、回球、二至三连击、喘气概率、172 组金雨站位、回旋钞、气泡反击、换装、首领重战、潜逃提示原文与临界伤害。
- 四名角色的击杀和潜逃结算，核对 150 / 140 经验、待领奖刷新、跨关读取、刷新续关、旧档兼容及新冒险清空记录。

## 新增图集的原始生图提示词

使用内置生图工具，参考本关现有图集生成透明底动作和道具，转为 WebP 使用。

<details>
<summary>jackpot.webp · 角色动作，参考 champion.webp 和 dive.webp</summary>

```text
Create an additional production sprite sheet for THIS EXACT original wealthy athlete, for the same 2D side-scrolling action game. The two supplied reference sheets show one original character in two costumes. Keep his precise identity, proportions, huge swept silver hair, green angular sunglasses, gold medallion chain, athletic wiry adult body, arrogant grin, golden watch, dark thick tapered ink outlines and crisp cel-shaded comic coloring. Reproduce neither the reference poses nor the old actions. NEW six poses only. Wide 1536x1024 canvas, strict grid 3 columns x 2 rows, each square cell is 512x512. Each cell contains one whole character only, clear margins of at least 22px on all four sides of every cell, no touching or crossing cells. All six faces point toward screen LEFT, all ground poses have both feet on a flat baseline. Consistent character scale. Real transparent alpha background between each silhouette. No writing, no grid lines, no shadows, no scenery, no loose projectiles or VFX.
TOP row ONLY wears original emerald green-white tennis shirt and shorts with green sneakers from reference 1. Top LEFT crouching slightly to wind up, mischievous smile, holding OPEN plump burgundy velvet sack with visible gold coins at hip, reaching into bag with other hand. Top CENTER full exuberant skyward toss, one arm fully extended high diagonally up and to the LEFT releasing a few tiny gold coins from palm, other hand holds that same red coin sack tight at waist, ecstatic laughing. Top RIGHT low dynamic fencing lunge to left, swinging a fan of three green banknotes gripped firmly in forward hand at chest height, one shoe back, cash readable, NO bag.
BOTTOM row ONLY wears original navy black teal gold scuba suit with strapped gold tank, hose, yellow fins, green sunglasses, silver hair exposed from reference 2. Bottom LEFT blowing a powerful bubble, cheeks puffed, leaning left, one hand holds the diving mouthpiece at his lips pointing left, free hand braced back on knee, leave clear space to left of mouth for a separate projectile sprite, do not draw bubble. Bottom CENTER scuba man throwing gold skyward, one palm extended high to upper left, other holds open red velvet pouch overflowing with gold at hip, triumphant grin. Bottom RIGHT scuba man out of breath, folded forward, both hands planted on knees, mouth open panting, tired expression, sagging shoulders, fins firmly grounded. No paddles or sports rackets anywhere.
```

</details>

<details>
<summary>loot.webp · 弹幕和道具，参考 supplies.webp</summary>

```text
Production-ready transparent sprite sheet of six NEW isolated arcade attack objects, using the same visual style and palette of my supplied game-items sheet. Glossy cel-shaded cartoon, bold dark outlines, lively white highlights, easy to read when tiny. True alpha transparency, no scene, no background gradients, no lettering, no numbers, no labels, no dividers, no frames, no shadows, no watermark. Wide 1536x1024 canvas, strict grid of 3 columns and 2 rows, each 512x512 square contains just one centered sprite fully inside that cell, 48px clear alpha margin to every edge of each cell. Top left: a perfectly round bright turquoise translucent soap bubble with a thin dark-blue and white outline, transparent cyan center, large glossy reflection, one single gold star coin floating inside; the coin is half the bubble diameter. Top center: the SAME cyan glossy soap bubble, empty inside, transparent middle with pale rainbow rim and white crescent reflections. Top right: this bubble at the moment of popping, a radial ring of cyan-white splash spikes and small droplets with completely open transparent center, NO coins. Bottom left: big dangerous falling gold coin with a star like the reference but surrounded by a bold hot red-orange flaming comet aura, face toward viewer, the round coin at bottom, pointed flames trail straight upward, arcade projectile. Bottom center: a three-bladed spinning boomerang made of THREE crisp green banknotes with gold edging and crown markings, triangular pinwheel shape riveted at the center by a gold medallion, curved white speed arcs near tips, no flames. Bottom right: bright gold coin striking the ground and bursting into a low fan of gold spark shards with thick amber edges, explosive impact sparkle suitable for a coin shower hitting the floor. Keep EVERYTHING inside each square.
```

</details>
