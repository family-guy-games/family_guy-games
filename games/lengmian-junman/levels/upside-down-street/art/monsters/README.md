# 小怪正式素材

每只怪一个目录，`atlas.png` 为该怪的正式图集；雏鸡四态（含宽幅冲锋）合并在同一张 1536×1127 图集。构建读取这些 PNG，压缩后写入发布包；源图、动作清单和重建资料在同名的 [`art-src/monsters/`](../../art-src/README.md) 下。

| 怪物 | 目录 | 最终动作 |
| --- | --- | --- |
| 忧郁拳手 | [melancholy-boxer/](melancholy-boxer/) | 待机、出拳、倒地 |
| 呕蛋炮手 | [egg-gunner/](egg-gunner/) | 待机、吐蛋、虚弱待机、虚弱吐蛋、倒地；两种蛋弹丸 |
| 大力螂 | [hammer-roach/](hammer-roach/) | 待机、砸地、飞跃、倒地 |
| 纯爱雏鸡 | [love-chick/](love-chick/) | `atlas.png`：待机、摇旗、倒地、横旗冲锋 |
| 赢叽副官 | [yingji-lieutenant/](yingji-lieutenant/) | 常态待机、刺击、倒地；血怒待战、刺击、举剑（1152×768，上下两排） |
| 爆浆麻将莓 | [mahjong-berry/](mahjong-berry/) | 正常／憋屎两形态各含待机、蓄力、投牌、甜笑、举牌、砸头、爆浆 |

共 36 个姿态和 2 种弹丸，其中副官新增血怒三态为本轮预览稿。旧共用图集已拆分，重复的雏鸡三态已移除。原 33 态的脚底、身体大小、麻将牌面坐标与图块像素保持不变。
