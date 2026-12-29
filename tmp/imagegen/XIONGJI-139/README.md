# XIONGJI-139 · 令旗雏鸡画风样稿

本次交付待机、挥旗两种静态样稿，供发起人确认画风。尚未获画风确认，未接入游戏，未制作完整动画或死亡帧。按最新任务评论，代码接入由编码老手负责。

## 生成来源

- 实际使用 imagegen CLI，经 Image API `/v1/images/edits` 传入 Boss 原图作为风格参考，绘制新角色；不是从旧版程序化图像描改。
- 调用模型参数：`gpt-image-2`；`quality=medium`，`size=1536x1024`，PNG，`background=opaque`。一次调用生成包含两姿态的原图，CLI 报告完成时间 33.6 秒。
- 完整提示词：`prompt-v1.txt`，使用 `--no-augment` 原样发送。
- 参考源：`games/lengmian-junman/levels/upside-down-street/art/boss.png`，本包保留字节一致的 `reference-boss.png`。
- 参考图 SHA-256：`a25c6962ef951b49d270daff262a0a4cc234ae24c0c2a37ae26bdd765d0fd03b`。
- 初始 `generate --prompt "Test" --dry-run` 成功；干跑只验证参数和环境，不生成图片、不调用网络。随后上述实际参考图调用成功。

## 图像与记录

所有文件位于本任务的 `tmp/imagegen/XIONGJI-139/`。

| 文件 | 内容 |
| --- | --- |
| `command-flag-chick-v1-generated.png` | 模型直接生成的绿底原图，1536×1024，未修改 |
| `command-flag-chick-v1-transparent.png` | 两姿态透明图集，1536×1024，RGBA |
| `command-flag-chick-v1-idle.png` | 左半幅待机图，768×1024，RGBA |
| `command-flag-chick-v1-wave.png` | 右半幅挥旗图，768×1024，RGBA |
| `preview-dark.png` / `preview-light.png` | 深色、浅色背景预览，含整帧高 170 px 的缩小检查；均非游戏截图 |
| `reference-boss.png` | 本次实际参考图副本 |
| `prompt-v1.txt` | 完整生成提示词 |
| `manifest.json` | 模型参数、后处理参数、检查结果、裁切位置及文件校验值 |
| `build-review.py` | 仅裁切、缩放、合成预览和记录检查结果的脚本，不绘制角色 |

## 透明底处理与检查

透明底由模型生成的纯绿背景经本地 chroma-key 得到，不是模型原生 Alpha。使用 imagegen 自带 `remove_chroma_key.py`：`#00ff00`、软蒙版、透明阈值 24、不透明阈值 180、去绿溢色；未腐蚀或模糊轮廓。

已查看深浅背景预览和缩小效果：羽毛、脚爪、旗杆及徽记可辨识，两姿态底部对齐、完整留边。像素检查：1,102,285 个全透明像素，7,668 个半透明像素；可见区域绿色通道比红蓝最大值高出 32 以上的像素为 0。两格中间留白透明，没有相互串入的内容。完整检查和包围盒见 `manifest.json`。

角色采用深灰绒羽、暖白肚皮、圆短雏鸡比例；令旗绘有红冠和白色双翼徽记，挥旗姿态增强旗帜金色亮边。旗帜是鼓舞视觉中心，黄色鼓舞连线仍应由游戏动态绘制。本次静态样稿不能证明游戏内比例、判定和完整动画效果。

## 后续接入约束

画风需由发起人明确确认后再推进。按任务既定要求保留：生命 48、不移动、不攻击、480 范围内其他小怪伤害提高 50%、死亡掉加速果和 3 处出场位置。以上是任务约束，本轮未重新核验游戏实现，也未改动玩法或共享素材。

没有运行 `npm ci --ignore-scripts`、`npm run build` 或 `npm test`，因为本次仅交付独立样稿；游戏内截图、死亡动作与回归验证留待代码接入阶段。

## 可复现命令

以下命令在仓库根目录执行；配置文件由运行环境预先提供，记录不包含任何密钥值。重跑生成可能得到不同像素，原始结果已随包保存。

```bash
source ~/.codex/imagegen.env >/dev/null 2>&1
export IMAGE_GEN="$HOME/.codex/skills/.system/imagegen/scripts/image_gen.py"
export IMAGE_GEN_PYTHON="$HOME/.codex/imagegen-venv/bin/python"
"$IMAGE_GEN_PYTHON" "$IMAGE_GEN" edit \
  --model gpt-image-2 \
  --image games/lengmian-junman/levels/upside-down-street/art/boss.png \
  --prompt-file tmp/imagegen/XIONGJI-139/prompt-v1.txt --no-augment \
  --size 1536x1024 --quality medium --background opaque --output-format png \
  --out tmp/imagegen/XIONGJI-139/command-flag-chick-v1-generated.png

"$IMAGE_GEN_PYTHON" "$HOME/.codex/skills/.system/imagegen/scripts/remove_chroma_key.py" \
  --input tmp/imagegen/XIONGJI-139/command-flag-chick-v1-generated.png \
  --out tmp/imagegen/XIONGJI-139/command-flag-chick-v1-transparent.png \
  --key-color '#00ff00' --soft-matte \
  --transparent-threshold 24 --opaque-threshold 180 --despill

"$IMAGE_GEN_PYTHON" tmp/imagegen/XIONGJI-139/build-review.py
```

生成与抠图命令默认不覆盖已有文件。预览脚本会重建本目录的派生预览和 manifest；需要本地 Pillow 与中文字体。
