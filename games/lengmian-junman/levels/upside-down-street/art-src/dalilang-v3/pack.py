"""Pack approved raster poses; no character generation or repainting."""
from pathlib import Path
import hashlib
import json
from PIL import Image

root = Path(__file__).resolve().parent
manifest = json.loads((root / "manifest.json").read_text())
atlas = Image.new("RGBA", (1600, 1600))
frames = []
# Foot/body pivots in the original approved PNGs (left-facing artwork).
pivots = [(500, 796), (530, 733), (420, 735), (420, 454)]
for index, (px, py) in enumerate(pivots, 1):
    source = root / f"pose-{index}.png"
    assert hashlib.sha256(source.read_bytes()).hexdigest() == manifest["files"][source.name]["sha256"]
    im = Image.open(source).convert("RGBA")
    box = im.getbbox()
    crop = im.crop(box)
    x, y = ((index - 1) % 2) * 800 + 18, ((index - 1) // 2) * 800 + 18
    assert crop.width + 36 <= 800 and crop.height + 36 <= 800
    atlas.paste(crop, (x, y))
    frames.append([x, y, crop.width, crop.height, px - box[0], py - box[1]])
atlas.save(root.parent.parent / "art/dalilang.png")
print(json.dumps(frames))
