# 纯爱雏鸡 V5：新增独立冲锋姿态

任务 XIONGJI-139，用户 2026-12-30 要求「为爱冲锋」时旗杆指向冲锋方向。本包只新增冲锋样稿，保留已验收的 V4 待机、摇旗和击败三态。

## 素材

- `generated-refined.png`：最终选用的 GPT 原始绿底输出。
- `rush-left.png`：向左冲锋透明 PNG，原始 1536×1024 画布。
- `rush-right.png`：上图的水平镜像，供左右方向验收。
- `rush-left-trimmed.png`：裁去空白后保留 24px 透明边距，便于独立贴图接入。
- `preview-dark.png`、`preview-light.png`：V4 待机与新增左右冲锋的静态对照，底部含缩小检查；不是游戏运行截图。
- `prompt.txt`、`prompt-refine.txt`、生成日志及 `manifest.json`：实际提示词、模型调用和素材哈希记录。
- `reference-v4-pose-*.png`：来自已确认附件 `01a2c160-dc52-7b08-bb44-86786cd2b499`。
- `reference-fringe.png`、`reference-fury.png`：本关实际 Boss 画风输入。
- `generated.png`：首轮原图，因旗布与横向旗杆连接不清楚而未选用；保留追溯。

## 实际生成与处理

使用已授权的 imagegen CLI `image_gen.py edit`，模型 `gpt-image-2`，质量 `high`，尺寸 `1536x1024`。两次调用均使用实际 Boss 参考图；第二次只修正旗布连接关系。

绿底通过 imagegen 的 `remove_chroma_key.py` 本地转为 alpha，参数为 `--key-color '#00ff00' --soft-matte --transparent-threshold 24 --opaque-threshold 180 --despill`。`package-review.py` 清除 alpha≤16 的残余噪点、裁切、缩放和水平镜像；没有程序化重绘角色。

## 接入状态与验证

新增姿态等待用户确认，尚未改动游戏代码或共享图集，也未推送发布。父任务约定「接入前先在子任务评论中贴出原图、透明底图和深色／浅色背景预览，真实 @ 发起人确认画风。确认后再修改代码」。本次确认范围只针对新增冲锋姿态。

已对 PNG 解码、透明边距、残留亮绿像素和镜像一致性做素材检查，并人工检查双背景及缩小预览。无业务代码改动，未重跑游戏构建与全量测试。

后续接入只替换 `lovePhase==='rush'` 的画面，保留 V4 其余三态与当前技能数值。冲锋应使用独立宽幅素材，并按角色躯干尺寸与脚部落点对齐，避免将整个横向旗杆硬压入原先 200×200 绘制区域导致角色缩小。命中距离、摇旗计时和撤销增益规则保持既有定义。
