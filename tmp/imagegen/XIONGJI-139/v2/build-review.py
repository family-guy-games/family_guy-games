"""Crop and compose previews from the actual GPT image; no character drawing."""

import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
PREFIX = "love-flag-chick-v2"
sheet = Image.open(ROOT / f"{PREFIX}-transparent.png").convert("RGBA")
assert sheet.size == (1536, 1024)


def font(size):
    return ImageFont.truetype("/System/Library/Fonts/PingFang.ttc", size)


frames = []
for index, (name, label) in enumerate((("idle", "捧花待机"), ("wave", "挥旗鼓舞"))):
    box = (index * 768, 0, (index + 1) * 768, 1024)
    frame = sheet.crop(box)
    frame.save(ROOT / f"{PREFIX}-{name}.png")
    bbox = frame.getchannel("A").getbbox()
    assert bbox and 0 < bbox[0] < bbox[2] < 768 and 0 < bbox[1] < bbox[3] < 1024
    frames.append({"name": name, "label": label, "crop_xyxy": box, "visible_bbox": bbox})

for name, label, bg, fg, secondary in (
    ("dark", "深色背景", "#20182e", "#f8eee3", "#c8b5d5"),
    ("light", "浅色背景", "#f3ede1", "#2c2533", "#625a67"),
):
    preview = Image.new("RGBA", (1536, 1320), bg)
    draw = ImageDraw.Draw(preview)
    draw.text((48, 16), f"令旗雏鸡 · 纯爱主题 V2 · {label}", fill=fg, font=font(34))
    draw.text((48, 64), "已调整花束与丘比特旗面；发型沿用旧版，待补充可读取的参考图", fill=secondary, font=font(25))
    preview.alpha_composite(sheet, (0, 100))
    draw.line((48, 1115, 1488, 1115), fill=secondary, width=1)
    for index, info in enumerate(frames):
        thumb = sheet.crop(info["crop_xyxy"])
        thumb.thumbnail((150, 170), Image.Resampling.LANCZOS)
        preview.alpha_composite(thumb, (48 + index * 160, 1130))
    draw.text((395, 1143), "左：捧花待机    右：挥旗鼓舞", fill=fg, font=font(27))
    draw.text((395, 1193), "缩小检查：整帧高 170 px（含旗与花）；静态合成预览。", fill=secondary, font=font(23))
    draw.text((395, 1234), "设定建议：原地示爱鼓舞队友，队友为爱冲锋。", fill=secondary, font=font(23))
    preview.convert("RGB").save(ROOT / f"preview-{name}.png")

alpha = sheet.getchannel("A")
counts = dict(enumerate(alpha.histogram()))
remaining_green = sum(
    1 for r, g, b, a in sheet.get_flattened_data()
    if a > 16 and g > 180 and g - max(r, b) > 32
)
center_clear = alpha.crop((754, 0, 782, 1024)).getbbox() is None
assert counts[0] > 0 and counts[255] > 0 and remaining_green == 0 and center_clear
manifest = {
    "issue": "XIONGJI-139",
    "stage": "partial-revision-awaiting-readable-hair-reference-not-integrated",
    "model": "gpt-image-2",
    "tool": "imagegen CLI image_gen.py edit",
    "endpoint": "/v1/images/edits",
    "quality": "medium",
    "cli_completion_seconds": 39.7,
    "size": "1536x1024",
    "output_format": "png",
    "background": "opaque; prompt specifies #00ff00",
    "prompt": "prompt-v2.txt, sent verbatim with --no-augment",
    "inputs": [
        {"role": "edit target", "file": "../command-flag-chick-v1-generated.png"},
        {"role": "boss style reference", "file": "../reference-boss.png", "actual_input": "games/lengmian-junman/levels/upside-down-street/art/boss.png"},
    ],
    "missing_input": {
        "role": "user hairstyle reference",
        "attachment_id": "01a2c06f-3a6d-70b1-afd9-f4d283f7514e",
        "result": "multica attachment download returned resource not found, exit code 4",
        "handling": "Not inspected or passed to model; previous hairstyle explicitly preserved",
    },
    "postprocess": {
        "tool": "imagegen remove_chroma_key.py",
        "key_color": "#00ff00", "soft_matte": True,
        "transparent_threshold": 24, "opaque_threshold": 180, "despill": True,
        "note": "local chroma-key alpha; not native model transparency",
        "alpha_cleanup": json.loads((ROOT / "alpha-processing.json").read_text()),
    },
    "validation": {
        "dimensions": sheet.size, "mode": sheet.mode,
        "transparent_pixels": counts[0], "opaque_pixels": counts[255],
        "partial_alpha_pixels": sum(v for k, v in counts.items() if 0 < k < 255),
        "visible_bright_key_green_pixels": remaining_green,
        "center_gap_clear": center_clear,
        "both_frames_have_clear_margins": True,
        "game_build_and_tests": "not run: standalone concept samples only",
    },
    "frames": frames,
    "files": {},
}
for record in manifest["inputs"]:
    record["sha256"] = hashlib.sha256((ROOT / record["file"]).read_bytes()).hexdigest()
for path in sorted(ROOT.iterdir()):
    if path.suffix in (".png", ".txt", ".py", ".md") or path.name == "alpha-processing.json":
        manifest["files"][path.name] = {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
(ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(manifest["validation"], ensure_ascii=False, indent=2))
print(json.dumps(frames, ensure_ascii=False, indent=2))
