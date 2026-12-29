# 令旗雏鸡 · 纯爱主题 V2 样稿

本版落实捧花、丘比特旗面与纯爱表情方向。发型尚未按用户参考图调整：附件 `01a2c06f-3a6d-70b1-afd9-f4d283f7514e` 经 Multica CLI 下载返回“资源不存在”（退出码 4），当前评论仅有该链接，没有可下载的新图片附件。没有查看或猜测参考图内容；生成提示词明确保留旧发型，预览也标出了这一待补事项。

## 已落实的修改

- 两个姿态均一翼握旗，另一翼捧红／珊瑚色玫瑰与暖白小花的花束，纸包和红色缎带收束轮廓。
- 旗面用丘比特持弓、爱心箭图案替换旧红冠白翼徽记，保留原旗形与金色亮边。
- 提示词将表情改为真挚、略害羞而坚定；待机表现捧花示爱，挥旗表现热情鼓舞。
- 保留上一版圆短体型、深灰绒羽、暖白胸腹，以及 Boss 参考的绘画质感、轮廓和暖光。

本目录的生成图、透明图和预览为画风讨论样稿，不代表已接入游戏或完成完整动画。V1 文件保持原样。

## “纯爱展示、为爱冲锋”的微调建议

建议暂名「纯爱旗手」，保留「令旗雏鸡」作为当前工作名。角色小传可以是：

> 一手鲜花，一手爱神旗。平时羞于开口，挥旗时却最勇敢；把想说的话化成鼓舞，让伙伴为爱向前。

推荐把“为爱冲锋”落实为队友受到鼓舞后的主题演出：本人原地捧花与挥旗，队友获得既有伤害加成。挥旗时胸口挺起、身体略向前，花束被稳稳护住；黄色连线可在接入阶段增加很小的爱心光点，保持连线清晰。后续受击可先护花，倒下时花束随身体落下，继续沿用原死亡和掉落时机。这些动作与特效是建议，未在本轮实现。

本次工作区的代码依据：

- `games/lengmian-junman/levels/upside-down-street/src/enemies.js:6`：摇旗手生命 48，攻击、前摇和速度均为 0。
- `games/lengmian-junman/levels/upside-down-street/src/battle.js:194`：480 范围内其他敌人获得鼓舞；`:214` 将伤害乘以 1.5。
- 同文件 `:226` 将旗手排除在主动追击／攻击分支之外，`:42` 保留死亡加速果掉落。

因此，若希望雏鸡本体真的发生冲锋位移，需要另定触发、距离及鼓舞中心如何跟随，属于玩法调整；本轮先按固定辅助的视觉设定出图。上述代码核对仅针对本工作区，不代表其他开发分支的当前状态。

## 生成及文件

实际通过 imagegen CLI 的 `edit` 调用 `gpt-image-2`，质量 medium，1536×1024，PNG。按顺序输入上一版生成图（编辑目标）和 Boss 原图（画风参考）。完整提示词在 `prompt-v2.txt`，使用 `--no-augment` 原样发送。

| 文件 | 内容 |
| --- | --- |
| `love-flag-chick-v2-generated.png` | 模型生成绿底原图 |
| `love-flag-chick-v2-transparent.png` | 两姿态透明图集 |
| `love-flag-chick-v2-idle.png` / `love-flag-chick-v2-wave.png` | 每张 768×1024 的独立透明姿态 |
| `preview-dark.png` / `preview-light.png` | 深浅背景预览，含 170 px 整帧缩小检查 |
| `prompt-v2.txt` / `manifest.json` | 提示词、实际输入、参数、透明检查和校验值 |
| `prepare-alpha.py` / `alpha-processing.json` | 清理很淡的背景噪点，保留原图花束中少量深绿叶片 |
| `love-flag-chick-v2-keyed.png` | imagegen 抠图脚本的中间输出 |
| `build-review.py` | 仅裁切、合成预览、记录检查结果，不绘制角色 |

Alpha 通过本地 chroma-key 得到：`#00ff00`、soft-matte、透明阈值 24、不透明阈值 180、despill。模型仍绘出了少量深绿叶片，因此后处理在花束内部恢复这些原图像素，避免被绿底抠图误伤；同时清除 Alpha 不高于 16 的淡色背景噪点。所有处理记录在 `alpha-processing.json`。未切换模型，也未改图像生成工具脚本。

产物路径为 `tmp/imagegen/XIONGJI-139/v2/`。本轮没有修改游戏代码或共享素材，没有运行游戏构建、测试，也没有生成游戏内截图。

## 重现调用

在仓库根目录、已有授权配置的环境执行。命令默认不覆盖已有输出；新增版本请更换输出名。密钥不写入本记录。

```bash
source ~/.codex/imagegen.env >/dev/null 2>&1
export IMAGE_GEN="$HOME/.codex/skills/.system/imagegen/scripts/image_gen.py"
export IMAGE_GEN_PYTHON="$HOME/.codex/imagegen-venv/bin/python"
"$IMAGE_GEN_PYTHON" "$IMAGE_GEN" edit \
  --model gpt-image-2 \
  --image tmp/imagegen/XIONGJI-139/command-flag-chick-v1-generated.png \
  --image games/lengmian-junman/levels/upside-down-street/art/boss.png \
  --prompt-file tmp/imagegen/XIONGJI-139/v2/prompt-v2.txt --no-augment \
  --size 1536x1024 --quality medium --background opaque --output-format png \
  --out tmp/imagegen/XIONGJI-139/v2/love-flag-chick-v2-generated.png

"$IMAGE_GEN_PYTHON" "$HOME/.codex/skills/.system/imagegen/scripts/remove_chroma_key.py" \
  --input tmp/imagegen/XIONGJI-139/v2/love-flag-chick-v2-generated.png \
  --out tmp/imagegen/XIONGJI-139/v2/love-flag-chick-v2-keyed.png \
  --key-color '#00ff00' --soft-matte \
  --transparent-threshold 24 --opaque-threshold 180 --despill

"$IMAGE_GEN_PYTHON" tmp/imagegen/XIONGJI-139/v2/prepare-alpha.py
"$IMAGE_GEN_PYTHON" tmp/imagegen/XIONGJI-139/v2/build-review.py
```
