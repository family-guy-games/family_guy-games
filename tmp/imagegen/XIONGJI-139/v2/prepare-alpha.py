"""Remove faint key noise and retain original dark foliage within the bouquets."""

import json
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent
raw = Image.open(ROOT / "love-flag-chick-v2-generated.png").convert("RGB")
keyed = Image.open(ROOT / "love-flag-chick-v2-keyed.png").convert("RGBA")
assert raw.size == keyed.size == (1536, 1024)
result = keyed.copy()
interior = keyed.getchannel("A").point(lambda a: 255 if a > 100 else 0).filter(ImageFilter.MinFilter(9))
flowers = ((442, 550, 684, 835), (1217, 566, 1456, 846))
restored = noise = 0
for y in range(result.height):
    for x in range(result.width):
        r, g, b, a = keyed.getpixel((x, y))
        sr, sg, sb = raw.getpixel((x, y))
        in_bouquet = any(l <= x < rgt and top <= y < bottom for l, top, rgt, bottom in flowers)
        if in_bouquet and interior.getpixel((x, y)) == 255 and sg < 170 and sg - max(sr, sb) > 16:
            result.putpixel((x, y), (sr, sg, sb, 255))
            restored += 1
        elif 0 < a <= 16:
            result.putpixel((x, y), (0, 0, 0, 0))
            noise += 1
result.save(ROOT / "love-flag-chick-v2-transparent.png")
record = {
    "alpha_noise_floor": 16,
    "faint_alpha_pixels_removed": noise,
    "original_foliage_pixels_restored": restored,
    "bouquet_regions_xyxy": flowers,
    "foliage_restoration_interior_margin_px": 4,
    "note": "Restore original model pixels only; no painted or synthesized character details",
}
(ROOT / "alpha-processing.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(record, ensure_ascii=False, indent=2))
