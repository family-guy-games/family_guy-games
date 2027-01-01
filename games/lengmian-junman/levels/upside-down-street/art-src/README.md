# 小怪源图与重建

六只怪使用同一套目录名：正式图集在 `art/monsters/<怪物名>/`，全部源图、提示词、批准记录和重建资料在 `art-src/monsters/<怪物名>/`。先按下表找到怪物，再看该目录的 `README.md` 与 `manifest.json`，不需要通过任务号或版本号找文件。

| 怪物 | 源图与动作清单 | 任务／最终版本 |
| --- | --- | --- |
| 忧郁拳手 | [melancholy-boxer/](monsters/melancholy-boxer/README.md) | XIONGJI-136；V4 待机、V7 出拳、V6 倒地 |
| 呕蛋炮手 | [egg-gunner/](monsters/egg-gunner/README.md) | XIONGJI-137；V4 五态与两种蛋弹丸 |
| 大力螂 | [hammer-roach/](monsters/hammer-roach/README.md) | XIONGJI-138；V3 地面三态、V6 飞跃 |
| 纯爱雏鸡 | [love-chick/](monsters/love-chick/README.md) | XIONGJI-139；V4 待机／摇旗／倒地，V5 冲锋 |
| 赢叽副官 | [yingji-lieutenant/](monsters/yingji-lieutenant/README.md) | XIONGJI-140；V4 三态＋2026-12-31 血怒 V1 三态 |
| 爆浆麻将莓 | [mahjong-berry/](monsters/mahjong-berry/README.md) | XIONGJI-141；两形态各七态 V4，爆浆沿用 V3 |

2026-12-29，发起人在 XIONGJI-135 对应聊天确认整体样稿并授权接入，后续修订的批准记录保存在对应怪物清单。主体由 imagegen CLI 的 `gpt-image-2`（high）生成／编辑，参考本关 `art/fringe.png`、`art/fury.png` 及对应角色已批准的稿件。透明度由本地色键取得，非模型原生透明；本次目录整理没有新增生成或重绘。

## 重建正式素材

在关卡目录执行（需要 Python + Pillow）：

```sh
python3 art-src/rebuild.py
```

- `pack-approved.py` 为炮手、大力螂、副官、麻将莓各生成独立 `atlas.png`，更新 `src/monster-atlas.js` 与对应清单。共 29 个姿态（含副官新增血怒三态）、2 个鸡蛋弹丸；不再打包重复的雏鸡三态。保持原姿态的缩放、脚底、牌面坐标与大力螂后脚局部修正。
- 副官 `rage/prepare.py` 可从保留的模型原图复现本地去底与刺剑长度校准；新增三态在副官图集下排，原 V4 上排像素和锚点不变。来源及待验收状态单独记录在副官清单，未沿用 V4 的批准日期。
- 拳手的 `build-atlas.py` 保持 1024×704 三格、同一面部尺度与脚点。`prepare-attack.py` 可用保留的 `attack-base.png`、抠图结果和蒙版复现 V7 腹部合成。
- 雏鸡的 `build-atlas.py` 将上排 512×512 三格与下排原尺寸 1172×615 冲锋合为一张 1536×1127 图集；`rush/prepare.py` 只提供原尺寸裁切，不再输出第二张正式纹理。左右朝向由运行时镜像，四态像素和脚点不变。
- 大力螂 `leap/prepare.py` 可从最终 V6 原始生成图重新抠出 `leap.png`；常规打包直接使用获批透明源图。

每怪清单中的路径均相对于清单所在目录，`frames` 的图集坐标以像素计。`files` 记录重建输入的 SHA-256，`atlas` 指向正式图集；版本、原任务与批准记录随清单保留。不同 Pillow 版本可能改变 PNG 编码，核对最终图像时同时比较 RGBA、尺寸和绘制参数。

## 验证与维护

在 `games/lengmian-junman` 执行：

```sh
npm ci --ignore-scripts
npm run build
npm test
node levels/upside-down-street/check-boxer.mjs
node levels/upside-down-street/check-dalilang.mjs
node levels/upside-down-street/check-monsters.mjs
npm run dev -- upside-down-street
```

专项检查实际绘制、双脚接地、左右朝向、麻将两形态、四种雏鸡姿态，以及离线版、Toy 子目录和横竖屏触控。目录整理时已逐帧核对原共用图集保留的 28 格：RGBA、大小、身体标尺、脚底、接触阴影和牌面区域均不变；拳手与雏鸡图像也逐像素一致。

当前目录只维护正式素材及重建所需来源。源图按动作命名（如 `idle`、`attack`、`wave`、`rush`、`leap`、`defeated`）；同怪不同形态放子目录。禁止再以任务号新建分散目录或保留无用途的重复图块。未采用试稿、评审压缩包及临时截图放仓库根目录 `tmp/imagegen/`，不提交；早期历史可从 Git 或原任务附件追溯。


## 场地素材

鸡汁斗界的养鸡场全景、土坡与木梁源图集中在 [scenery/chicken-farm/](scenery/chicken-farm/README.md)，包含 `gpt-image-2` 原始输出、实际提示词、SHA-256 清单和独立 `rebuild.py`。场地重建只更新 `art/sky.png`、`art/road.png`，不运行或修改六怪重建链。
