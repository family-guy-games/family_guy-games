# 呕蛋炮手

XIONGJI-137，最终 V4。正式图集：`../../../art/monsters/egg-gunner/atlas.png`。动作、源图哈希及图集坐标见 `manifest.json`。

| 动作 | 源图 | 运行时帧 |
| --- | --- | --- |
| 待机 | `idle.png` | `gunner-idle` |
| 吐蛋 | `attack.png` | `gunner-attack` |
| 虚弱待机 | `weak-idle.png` | `gunner-weak` |
| 虚弱吐蛋 | `weak-attack.png` | `gunner-weak-attack` |
| 倒地（两状态共用） | `defeated.png` | `gunner-defeated` |

`revision-note.txt` 保留获批版本记录。正常蛋与臭蛋从两张攻击源图切出，分别为 `egg`、`stink-egg`，与本体打包在同一图集；源图保持原样。

在关卡目录运行 `python3 art-src/rebuild.py`（需要 Pillow）重建。随后在游戏目录执行构建、完整测试与 `node levels/upside-down-street/check-monsters.mjs`。
