"""Pack approved raster poses; this script does not draw the character."""
from pathlib import Path
from math import dist
from PIL import Image

HERE = Path(__file__).resolve().parent
CELL_W, CELL_H = 1024, 704
FOOT_X, FOOT_Y = 512, 656
BODY_HEIGHT = 540

# Source-image anatomical landmarks: nose tip -> outer ear rim. This diagonal
# rotates with the head, unlike a bounding box that includes hair, smoke or tail.
# 164 atlas pixels preserves V4 idle's head scale. Apply one uniform scale to
# each entire pose, preserving its painted anatomy. Never stretch body parts.
HEAD_SPAN = 164
POSES = [
    ('idle', ((126, 149), (271, 64)), (251, 578)),
    ('attack', ((652, 350), (800, 297)), (767, 781)),
    ('defeated', ((794, 380), (960, 420)), (790, 718)),
]
atlas = Image.new('RGBA', (CELL_W * len(POSES), CELL_H))
for index, (name, head, ground) in enumerate(POSES):
    pose = Image.open(HERE / f'{name}.png').convert('RGBA')
    # Chroma-keyed V6 has faint disconnected background residue below 10%
    # opacity. Remove that residue before measuring/cropping, not body pixels.
    if name == 'defeated':
        pose.putalpha(pose.getchannel('A').point(lambda alpha: 0 if alpha <= 24 else alpha))
    box = pose.getbbox()
    if not box:
        raise ValueError(f'Empty pose: {name}')
    scale = HEAD_SPAN / dist(*head)
    pose = pose.crop(box)
    width, height = round(pose.width * scale), round(pose.height * scale)
    pose = pose.resize((width, height), Image.Resampling.LANCZOS)
    x = FOOT_X - round((ground[0] - box[0]) * scale)
    y = FOOT_Y - round((ground[1] - box[1]) * scale)
    if not (4 <= x and x + width <= CELL_W - 4 and 4 <= y and y + height <= CELL_H - 4):
        raise ValueError(f'Pose crosses cell boundary: {name}, {(x, y, width, height)}')
    atlas.alpha_composite(pose, (index * CELL_W + x, y))
    print(f'{name}: scale={scale:.4f}, bounds={width}x{height}, head span={HEAD_SPAN}')
out = HERE.parents[2] / 'art/monsters/melancholy-boxer/atlas.png'
out.parent.mkdir(parents=True, exist_ok=True)
atlas.save(out, optimize=True)
print(f'{out.name}: {atlas.size}, 3 poses, foot anchor {FOOT_X},{FOOT_Y}')
