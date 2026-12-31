# 赢叽副官

XIONGJI-140，最终 V4。正式图集：`../../../art/monsters/yingji-lieutenant/atlas.png`；提示词在 `prompt.txt`，全部源图、哈希及绘制参数见 `manifest.json`。

| 动作 | 源图 | 运行时帧 |
| --- | --- | --- |
| 待机／前摇／受击 | `idle.png` | `hen-idle` |
| 刺击 | `attack.png` | `hen-attack` |
| 坐倒 | `defeated.png` | `hen-defeated` |

待机脚底沿用源图 y=417，坐倒身体接触面为 y=350，不能以更低的剑尖定位地面；刺击沿用原脚底。源图、身体比例与取消额外正弦浮动的行为不变。

血怒沿用本组 V4 图集，由 `src/scene.js` 以脚点为原点做前倾/压低，叠加红色气焰、怒气符号、剑影和倒计时。剑气雨仍使用刺击图的局部手剑旋转。均为运行时表现，不新增源图或改变图集裁切与来源记录。

在关卡目录执行 `python3 art-src/rebuild.py`（需要 Pillow）；构建后执行完整测试与 `check-monsters.mjs`。
