"""Crop and preview an actual GPT-generated image; does not draw the character."""

import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent
sheet = Image.open(ROOT / "command-flag-chick-v1-transparent.png").convert("RGBA")
assert sheet.size == (1536, 1024)
font_path = next(
    p for p in (
        Path("/System/Library/Fonts/PingFang.ttc"),
        Path("/System/Library/Fonts/STHeiti Medium.ttc"),
    ) if p.exists()
)


def font(size):
    return ImageFont.truetype(str(font_path), size)


frames = []
for index, (name, label) in enumerate((("idle", "待机"), ("wave", "挥旗"))):
    box = (index * 768, 0, (index + 1) * 768, 1024)
    frame = sheet.crop(box)
    frame.save(ROOT / f"command-flag-chick-v1-{name}.png")
    bbox = frame.getchannel("A").getbbox()
    assert bbox and 0 < bbox[0] < bbox[2] < 768 and 0 < bbox[1] < bbox[3] < 1024
    frames.append({"name": name, "label": label, "crop_xyxy": box, "visible_bbox": bbox})

themes = [
    ("dark", "深色背景", "#20182e", "#f8eee3", "#c8b5d5"),
    ("light", "浅色背景", "#f3ede1", "#2c2533", "#625a67"),
]
for name, label, background, foreground, secondary in themes:
    preview = Image.new("RGBA", (1536, 1320), background)
    draw = ImageDraw.Draw(preview)
    draw.text((48, 18), f"令旗雏鸡 · {label} · 画风确认样稿", fill=foreground, font=font(34))
    draw.text((48, 65), "左：待机    右：挥旗    |    gpt-image-2 + Boss 原图参考", fill=secondary, font=font(23))
    preview.alpha_composite(sheet, (0, 100))
    draw.line((48, 1115, 1488, 1115), fill=secondary, width=1)
    for index, info in enumerate(frames):
        frame = sheet.crop(info["crop_xyxy"])
        frame.thumbnail((150, 170), Image.Resampling.LANCZOS)
        preview.alpha_composite(frame, (48 + index * 160, 1130))
    draw.text((395, 1143), "缩小检查：整帧高 170 px（含令旗）", fill=foreground, font=font(27))
    draw.text((395, 1193), "样稿合成，非游戏截图；尚未接入或制作完整动画。", fill=secondary, font=font(23))
    draw.text((395, 1234), "黄色鼓舞连线由游戏绘制，不烘焙进角色 PNG。", fill=secondary, font=font(23))
    preview.convert("RGB").save(ROOT / f"preview-{name}.png")

alpha = sheet.getchannel("A")
counts = dict(enumerate(alpha.histogram()))
remaining_green = sum(
    1 for red, green, blue, opacity in sheet.get_flattened_data()
    if opacity > 16 and green - max(red, blue) > 32
)
assert counts[0] > 0 and counts[255] > 0
assert remaining_green == 0
assert alpha.crop((740, 0, 792, 1024)).getbbox() is None

manifest = {
    "issue": "XIONGJI-139",
    "stage": "style-review-sample-not-integrated",
    "generation": {
        "model": "gpt-image-2",
        "tool": "imagegen CLI image_gen.py edit",
        "endpoint": "/v1/images/edits",
        "purpose": "New character generated from a style-reference image",
        "quality": "medium",
        "size": "1536x1024",
        "background": "opaque, prompt specifies #00ff00",
        "output_format": "png",
        "prompt_file": "prompt-v1.txt",
        "reference_source": "games/lengmian-junman/levels/upside-down-street/art/boss.png",
        "reference_copy": "reference-boss.png",
        "reference_sha256": hashlib.sha256((ROOT / "reference-boss.png").read_bytes()).hexdigest(),
        "cli_completion_seconds": 33.6,
        "dry_run": "passed; did not make a network request",
    },
    "postprocess": {
        "method": "local chroma-key removal; alpha is not native model transparency",
        "tool": "imagegen remove_chroma_key.py",
        "key_color": "#00ff00",
        "soft_matte": True,
        "transparent_threshold": 24,
        "opaque_threshold": 180,
        "despill": True,
        "edge_contract": 0,
        "edge_feather": 0,
        "other": "Only crop, resize and background/text preview composition; no procedural character art",
    },
    "validation": {
        "dimensions": sheet.size,
        "mode": sheet.mode,
        "transparent_pixels": counts[0],
        "opaque_pixels": counts[255],
        "partially_transparent_pixels": sum(v for k, v in counts.items() if 0 < k < 255),
        "visible_green_dominance_pixels_over_32": remaining_green,
        "center_gap_clear": True,
        "both_frames_have_clear_margins": True,
        "game_build_and_tests": "not run: sample art only; no game or shared asset changes",
    },
    "frames": frames,
    "files": {},
}
for path in sorted(ROOT.iterdir()):
    if path.suffix in (".png", ".txt", ".py"):
        manifest["files"][path.name] = {
            "bytes": path.stat().st_size,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
(ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(manifest["validation"], ensure_ascii=False, indent=2))
print(json.dumps(frames, ensure_ascii=False, indent=2))
