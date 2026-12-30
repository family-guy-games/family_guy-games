"""Crop the approved keyed V5 pose; the game mirrors it for the other direction."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
image = Image.open(ROOT / 'keyed.png').convert('RGBA')
assert image.size == (1536, 1024)
alpha = image.getchannel('A').point(lambda a: 0 if a <= 16 else a)
image.putalpha(alpha)
bounds = alpha.getbbox()
assert bounds == (119, 267, 1243, 834)
crop = image.crop(bounds)
result = Image.new('RGBA', (crop.width + 48, crop.height + 48))
result.alpha_composite(crop, (24, 24))
out = ROOT.parents[3] / 'art/monsters/love-chick/rush.png'
out.parent.mkdir(parents=True, exist_ok=True)
result.save(out)
