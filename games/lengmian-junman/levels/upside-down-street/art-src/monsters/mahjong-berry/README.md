# 爆浆麻将莓

XIONGJI-141，两形态最终 V4，爆浆沿用已批准 V3。正式图集：`../../../art/monsters/mahjong-berry/atlas.png`。`normal/` 为正常形态，`sick/` 为憋屎形态；每个目录各有以下七张源图及 `prompt.txt`。

| 动作 | 文件名 | 运行时帧后缀 |
| --- | --- | --- |
| 待机 | `idle.png` | `idle` |
| 蓄力 | `charge.png` | `charge` |
| 投牌 | `throw.png` | `throw` |
| 甜笑 | `sweet.png` | `sweet` |
| 举牌 | `raise.png` | `raise` |
| 砸头 | `smash.png` | `smash` |
| 爆浆 | `burst.png` | `burst` |

帧名前缀分别为 `berry-`、`berry-sick-`，完整映射、源图哈希、脚底与牌面区域见 `manifest.json`。两张爆浆源图分别与获批 V3 原图逐字节一致。运行时在持牌图内面绘制 34 种合法花色，左右转身不镜像文字；图集整理保留这些坐标和原有随机牌面规则。

在关卡目录执行 `python3 art-src/rebuild.py`（需要 Pillow）。构建后执行完整测试与 `check-monsters.mjs`，覆盖两形态各动作、随机牌面及单次爆浆结算。
