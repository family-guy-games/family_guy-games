# XIONGJI-138 · 蟑螂肌肉男画风样稿

本目录仅供发起人确认画风。游戏接入由编码老手负责，本任务未修改游戏代码、图集或共享素材。

## 图像来源

- 通道：发起人明确授权的 imagegen CLI / Image API。
- 实际请求模型：`gpt-image-2`；接口：`/v1/images/edits`；`quality=high`、`size=1024x1024`、PNG、关闭提示词自动扩写。
- 唯一外部画风参考：`games/lengmian-junman/levels/upside-down-street/art/boss.png`，原样副本为 `boss-reference.png`。
- 待机请求实际上传 Boss 原图；攻击请求实际上传 Boss 原图和本任务的 `idle-original.png`，用于维持同一角色与武器外观。未使用上一版失败小怪图、SVG、Canvas 或程序化渐变作为素材来源。
- 完整实际提示词见 `prompt-idle.txt` 和 `prompt-attack.txt`；参数和参考图 SHA-256 见 `generation-record.json`。

## 文件

| 文件 | 用途 |
| --- | --- |
| `idle-original.png` / `attack-original.png` | GPT 原始绿底结果，未经抠图或重绘 |
| `idle-transparent.png` / `attack-transparent.png` | 1024×1024 RGBA 样稿 |
| `preview-dark.png` / `preview-light.png` | 深色／浅色背景合成，附缩小可读性检查 |
| `preview-reference.png` | Boss 原图局部与两张样稿对照 |
| `boss-reference.png` | 实际使用的 Boss 原图副本 |
| `prompt-idle.txt` / `prompt-attack.txt` | 完整提示词 |
| `generation-record.json` | 模型、输入、参数、生成与后处理记录 |
| `validation.json` | 尺寸、透明通道、边缘留白检查 |
| `make-previews.py` | 仅合成预览与检查透明通道，不生成或绘制角色 |

透明底由 GPT 绿底原图经本地 chroma-key 抠图得到，不是模型原生透明输出。保留原始画布，不作角色补绘，不缩放或裁切交付的独立透明 PNG。

## 复现

在仓库根目录，使用本机已配置的 imagegen 环境；环境配置文件不包含在交付物中。以下命令不打印密钥。

```sh
source ~/.codex/imagegen.env >/dev/null 2>&1
export IMAGE_GEN="$HOME/.codex/skills/.system/imagegen/scripts/image_gen.py"
export IMAGE_GEN_PYTHON="$HOME/.codex/imagegen-venv/bin/python"

"$IMAGE_GEN_PYTHON" "$IMAGE_GEN" edit \
  --model gpt-image-2 \
  --image games/lengmian-junman/levels/upside-down-street/art/boss.png \
  --prompt-file tmp/imagegen/XIONGJI-138/prompt-idle.txt --no-augment \
  --size 1024x1024 --quality high --output-format png \
  --out tmp/imagegen/XIONGJI-138/idle-original.png

"$IMAGE_GEN_PYTHON" "$IMAGE_GEN" edit \
  --model gpt-image-2 \
  --image games/lengmian-junman/levels/upside-down-street/art/boss.png \
  --image tmp/imagegen/XIONGJI-138/idle-original.png \
  --prompt-file tmp/imagegen/XIONGJI-138/prompt-attack.txt --no-augment \
  --size 1024x1024 --quality high --output-format png \
  --out tmp/imagegen/XIONGJI-138/attack-original.png

for pose in idle attack; do
  "$IMAGE_GEN_PYTHON" "$HOME/.codex/skills/.system/imagegen/scripts/remove_chroma_key.py" \
    --input "tmp/imagegen/XIONGJI-138/${pose}-original.png" \
    --out "tmp/imagegen/XIONGJI-138/${pose}-transparent.png" \
    --auto-key corners --soft-matte \
    --transparent-threshold 30 --opaque-threshold 180 --despill
done

"$IMAGE_GEN_PYTHON" tmp/imagegen/XIONGJI-138/make-previews.py
```

已有文件时 CLI 会拒绝覆盖；重新生成应使用新的文件名，避免丢失原稿。模型输出具有随机性，上述命令记录实际工作流，不保证再次生成逐像素相同的结果。

## 确认与接入边界

本轮需确认：两张样稿是否符合 Boss 画风；蟑螂、肌肉和重锤是否易识别；砸地姿态与橙色冲击效果是否合适。

本轮仅两张画风样稿，不是最终动画图集。受击／死亡等姿态尚未补齐；攻击样稿包含橙色冲击绘制，正式接入应由编码老手与现有独立震地特效协调，避免重复叠加。两张图应在接入时确定脚底锚点和角色缩放，不应直接按整张画布高度对齐。

本轮没有运行 `npm ci --ignore-scripts`、`npm run build`、`npm test`，没有游戏内截图。图片预览不能替代玩法回归。后续接入应保持生命 132、伤害 18、前摇 0.9 秒、移速 88、攻击距离 192、出场与必掉生命果规则，并验证攻击判定和震地反馈。
