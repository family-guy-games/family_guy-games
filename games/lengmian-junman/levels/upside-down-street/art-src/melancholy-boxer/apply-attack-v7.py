"""Composite the GPT-edited belly; preserve original pixels elsewhere."""
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

HERE = Path(__file__).resolve().parent
base = Image.open(HERE / 'attack-v5.png').convert('RGBA')
edited = Image.open(HERE / 'attack-v7-cutout.png').convert('RGBA')
mask = Image.open(HERE / 'attack-v7-mask.png').getchannel('A')
assert base.size == edited.size == mask.size == (1536, 1024)
# Feather only the seam of the local edit. No stretching or painted geometry.
blend = ImageChops.invert(mask).filter(ImageFilter.GaussianBlur(3))
result = Image.composite(edited, base, blend)
result.save(HERE / 'attack.png', optimize=True)
print('attack.png: GPT belly edit composited, original pixels kept outside mask feather')
