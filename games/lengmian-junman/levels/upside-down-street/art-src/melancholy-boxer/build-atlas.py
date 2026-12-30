"""Pack approved raster poses; this script does not draw the character."""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
CELL_W, CELL_H = 768, 640
FOOT_X, FOOT_Y = 384, 600
BODY_HEIGHT = 540

# Cropped-pose anchors are proportions of that pose's nontransparent bounds.
# Idle/attack share head-to-foot scale; the already reclined defeat is shorter.
POSES = [('idle', 540, .46), ('attack', 540, .56), ('defeat', 330, .46)]
atlas = Image.new('RGBA', (CELL_W * len(POSES), CELL_H))
for index, (name, height, anchor) in enumerate(POSES):
    pose = Image.open(HERE / f'{name}.png').convert('RGBA')
    box = pose.getbbox()
    if not box:
        raise ValueError(f'Empty pose: {name}')
    pose = pose.crop(box)
    width = round(pose.width * height / pose.height)
    pose = pose.resize((width, height), Image.Resampling.LANCZOS)
    x, y = FOOT_X - round(width * anchor), FOOT_Y - height
    if not (4 <= x and x + width <= CELL_W - 4 and 4 <= y):
        raise ValueError(f'Pose crosses cell boundary: {name}, {x}, {width}')
    atlas.alpha_composite(pose, (index * CELL_W + x, y))
out = HERE.parent.parent / 'art' / 'melancholy-boxer.png'
atlas.save(out, optimize=True)
print(f'{out.name}: {atlas.size}, 3 poses, foot anchor {FOOT_X},{FOOT_Y}')
