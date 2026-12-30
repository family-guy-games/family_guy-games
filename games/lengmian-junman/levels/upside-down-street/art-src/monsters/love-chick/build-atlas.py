"""Repack the approved V4 poses with their original crop and placement."""
from pathlib import Path
import json
from PIL import Image

HERE = Path(__file__).resolve().parent
manifest = json.loads((HERE / 'manifest.json').read_text())
atlas = Image.new('RGBA', (1536, 512))
for frame in manifest['frames']:
    pose = Image.open(HERE / frame['source']).convert('RGBA')
    assert pose.getbbox() == tuple(frame['crop']), frame['action']
    pose = pose.crop(frame['crop']).resize(frame['size'], Image.Resampling.LANCZOS)
    atlas.alpha_composite(pose, (frame['pose'] * 512 + (512 - pose.width) // 2, 500 - pose.height))
out = HERE.parents[2] / 'art/monsters/love-chick/atlas.png'
out.parent.mkdir(parents=True, exist_ok=True)
atlas.save(out, optimize=True)
print('纯爱雏鸡: idle / wave / defeated, 1536x512; rush is a separate wide pose.')
