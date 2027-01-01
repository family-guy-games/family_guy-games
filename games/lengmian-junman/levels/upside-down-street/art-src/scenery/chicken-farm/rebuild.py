"""Rebuild the runtime scenery from the two retained, original model outputs.

Requires Pillow. Run from any working directory; no network/API call is made.
The surface crops are entirely inside the slabs, so no chroma-key is needed.
"""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
ART = HERE.parents[2] / "art"


def tile(image, bounds, size):
    result = image.crop(bounds).resize(size, Image.Resampling.LANCZOS).convert("RGB")
    # Join both ends to the same row color over 16 pixels, avoiding repeat seams.
    original = result.copy()
    width, height = result.size
    for y in range(height):
        edge = tuple((a + b) // 2 for a, b in zip(original.getpixel((0, y)), original.getpixel((width - 1, y))))
        for x in range(16):
            amount = x / 16
            for column in (x, width - 1 - x):
                pixel = original.getpixel((column, y))
                result.putpixel((column, y), tuple(round(a * (1 - amount) + b * amount) for a, b in zip(edge, pixel)))
    return result


sky = Image.open(HERE / "sky-generated.png").convert("RGB")
sky.resize((2160, 720), Image.Resampling.LANCZOS).save(ART / "sky.png", optimize=True)
source = Image.open(HERE / "surfaces-generated.png")
road = Image.new("RGB", (512, 256))
road.paste(tile(source, (448, 192, 1088, 420), (512, 192)), (0, 0))
road.paste(tile(source, (460, 630, 1100, 710), (512, 64)), (0, 192))
road.save(ART / "road.png", optimize=True)
print("Rebuilt art/sky.png (2160x720), art/road.png (512x256)")
