# 纯爱雏鸡冲锋 · 最终 V5

XIONGJI-139，2026-12-30。批准评论 `01a2c56c-be7d-7cc1-bdb4-7eb987b6a0c0`，现已合入 `art/monsters/love-chick/atlas.png` 的 `(0,512,1172,615)` 区域。

`generated.png` 是旗布连接修正后最终采用的 GPT 原始输出。`prompt-initial.txt` 和 `prompt.txt` 分别记录初次编辑、最终修正的实际提示词；`provenance.json` 保存模型、参考图与批准记录，源文件哈希归入上级 `manifest.json`。未采用的首轮图片、重复参考图、左右镜像副本、静态预览与生成日志已清理。

`keyed.png` 保留实际色键处理结果，原处理参数为绿色背景 `#00ff00`、soft matte、透明阈值 24、不透明阈值 180、despill。在本关目录执行 `python3 art-src/monsters/love-chick/build-atlas.py`（需要 Pillow），内部通过 `rush/prepare.py` 清除 alpha≤16 的噪点并裁切、加 24px 边距，将原尺寸 1172×615 的冲锋放入合并图集。脚本不重绘角色，左右方向由游戏镜像同一图片。

待机、摇旗和倒地继续使用本怪目录中的 `idle.png`、`wave.png`、`defeated.png` 及 `art/monsters/love-chick/atlas.png`。专项回归 `check-love-chick.mjs` 随 `npm test` 运行，覆盖 V4/V5 实际绘制、脚底锚点、冲锋命中、暂停和重开。
