# 纯爱雏鸡

XIONGJI-139。四个最终动作全部归档在本目录，正式素材集中在 `../../../art/monsters/love-chick/`；完整来源、批准评论、附件、哈希与绘制坐标见 `manifest.json`。

| 动作 | 源图 | 正式素材 | 最终版本 |
| --- | --- | --- | --- |
| 捧花待机 | `idle.png` | `atlas.png` 第 1 格 | V4 |
| 摇旗蓄力 | `wave.png` | `atlas.png` 第 2 格 | V4 |
| 倒地 | `defeated.png` | `atlas.png` 第 3 格 | V4 |
| 横旗冲锋 | `rush/keyed.png` | `atlas.png` 下排 `(0,512,1172,615)` | V5 |

`prompt.txt` 为 V4 提示词；`rush/` 保留冲锋最终原图、色键结果、提示词、批准记录及裁切脚本。四个动作合并为一张图集，左右朝向由游戏镜像同一裁切区域。

在关卡目录执行 `python3 art-src/rebuild.py`（需要 Pillow）重建所有正式素材。只重建本怪时执行 `python3 art-src/monsters/love-chick/build-atlas.py`（内部读取 `rush/prepare.py` 的裁切结果）。

V4 三态沿用原裁切与等比缩放，放在 512×512 单元格，底边 y=500。图集尺寸为1536×1127，冲锋区域从 (0,512) 开始。冲锋沿用 24px 边距、1172×615 尺寸和前脚接地点 (656,512)，不能以更低的旗布底边作为脚底；游戏绘制矩形仍为 (-175,-107,246,129)。未重新绘制角色。

`check-love-chick.mjs` 随完整 `npm test` 执行，覆盖四种姿态、摇旗增益、冲锋命中、脚底、暂停和重开；旧共用图集中的重复三态已经移除。
