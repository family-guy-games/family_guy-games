# 大力螂

XIONGJI-138。正式图集：`../../../art/monsters/hammer-roach/atlas.png`。全部姿态、身体标尺、脚底、接触阴影及源图哈希见 `manifest.json`。

| 动作 | 源图 | 最终版本 | 运行时帧 |
| --- | --- | --- | --- |
| 待机 | `idle.png` | V3 | `roach-idle` |
| 地面砸地 | `slam.png` | V3 | `roach-attack` |
| 飞跃蓄力 | `leap.png` | V6 | `roach-fly` |
| 倒地 | `defeated.png` | V3 | `roach-defeated` |

`prompt.txt` 保留 V3 提示词；`leap/` 保存最终 V6 原图、提示词、来源记录与抠图脚本。V6 保留长柄锤、双手错握、屈肘后引及头胸前压；身体高度按 530 源图像素、水平锚点 x=480 归一，举锤与翅膀不计入身体标尺。

在关卡目录执行 `python3 art-src/rebuild.py` 生成正式图集。仅需重做飞跃透明源图时运行 `python3 art-src/monsters/hammer-roach/leap/prepare.py`。两者都需要 Pillow。

重建沿用原有后脚修正：待机后脚下降 41 源图像素、砸地下降 28 像素，仅延展后踝并平移完整脚爪；保留手、锤、火花与近脚。地面锚点为 y=793／689，倒地前臂为 y=365。原始透明源图不变，变形范围写入清单 `local_edits`。身体不额外上下浮动，双脚接触阴影跟随朝向与落地压缩，离地时不绘制。

构建后执行 `check-dalilang.mjs`、`check-monsters.mjs`，核对双脚接地、左右朝向、飞跃、死亡落地、离线与 Toy 子目录、横竖屏触控。
