# 赢叽副官

XIONGJI-140 的已确认常态 V4，加 2026-12-31 按聊天要求制作的血怒 V1（本地预览，尚未记录用户验收）。正式图集：`../../../art/monsters/yingji-lieutenant/atlas.png`，1152×768；原 V4 三格保留在上排，血怒三格在下排。全部源图、哈希及绘制参数见 `manifest.json`。

| 动作 | 源图 | 运行时帧 |
| --- | --- | --- |
| 待机／前摇／受击 | `idle.png` | `hen-idle` |
| 刺击 | `attack.png` | `hen-attack` |
| 坐倒 | `defeated.png` | `hen-defeated` |
| 血怒待战／前摇／受击 | `rage/idle.png` | `hen-rage-idle` |
| 血怒刺击 | `rage/attack.png` | `hen-rage-attack` |
| 血怒举剑／剑气雨 | `rage/rain.png` | `hen-rage-rain` |

待机脚底沿用源图 y=417，坐倒身体接触面为 y=350，不能以更低的剑尖定位地面；刺击沿用原脚底。源图、身体比例与取消额外正弦浮动的行为不变。

血怒 V1 由 local-imagegen 的原版 CLI，以 `idle.png`、`attack.png` 为参考，使用 `gpt-image-2`、high、3072×1024 编辑生成。`rage/generated.png` 保留模型原图，完整提示词在 `rage/prompt.txt`；怒目、炸羽、扬发、红色边缘光和前倾姿态绘制在本体中。没有改变原版圆胖体型、栗色卷发、红领巾或刺剑身份。

透明度由 `rage/prepare.py` 本地去洋红底得到，非模型原生透明。模型生成的刺击剑偏短，脚本只延长直剑刃 320px，身体、手、护手、脚点不拉伸。三个姿态的身体标尺分别为 800／820／760，按躯干和头部大小校准，避免把举剑的武器高度算作身体高度；接地 y 分别为 911／906／961，横向锚点为 590／985／500。原 V4 三格与其绘制参数逐像素保留。

`src/scene.js` 按血怒状态切换完整三态，不再对原常态图剪切变形，也不在血怒举剑时拼接旋转手部。红色气焰、火星、两道剑身残影、倒计时文字及红条仍实时绘制；文字位置为举剑预留高度。到期恢复 V4；死亡仍使用原坐倒图。5秒、移速／攻频×2、伤害不变的逻辑沿用。

重建透明源图：`python3 art-src/monsters/yingji-lieutenant/rage/prepare.py`。常规图集重建直接读取这三张透明源图，不再次调用生图 API。

在关卡目录执行 `python3 art-src/rebuild.py`（需要 Pillow）；构建后执行完整测试与 `check-monsters.mjs`。
