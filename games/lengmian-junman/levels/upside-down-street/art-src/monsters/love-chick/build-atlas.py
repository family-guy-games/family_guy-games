"""Pack approved V4 + V5 into one atlas, without resampling the rush pose."""
from pathlib import Path
import json
from PIL import Image
import runpy

HERE = Path(__file__).resolve().parent
manifest = json.loads((HERE / 'manifest.json').read_text())
atlas = Image.new('RGBA', (1536, 1127))
for frame in manifest['frames']:
    pose = Image.open(HERE / frame['source']).convert('RGBA')
    assert pose.getbbox() == tuple(frame['crop']), frame['action']
    pose = pose.crop(frame['crop']).resize(frame['size'], Image.Resampling.LANCZOS)
    atlas.alpha_composite(pose, (frame['pose'] * 512 + (512 - pose.width) // 2, 500 - pose.height))
rush = runpy.run_path(str(HERE / 'rush/prepare.py'))['result']
atlas.alpha_composite(rush, (0, 512))
out = HERE.parents[2] / 'art/monsters/love-chick/atlas.png'
out.parent.mkdir(parents=True, exist_ok=True)
atlas.save(out, optimize=True)
print('纯爱雏鸡: idle / wave / defeated / rush, one 1536x1127 atlas.')
