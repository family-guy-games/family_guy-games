"""Rebuild the approved V6 transparency from its selected generated image."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
image = Image.open(ROOT / 'generated.png').convert('RGBA')
pixels = []
for r, g, b, _ in image.get_flattened_data():
    excess = g - max(r, b)
    alpha = round(255 * (1 - min(1, max(0, (excess - 20) / 100))))
    pixels.append((r, min(g, max(r, b)) if excess > 20 else g, b, alpha))
image.putdata(pixels)
image.save(ROOT.parent / 'approved/138-flight-v6.png')
