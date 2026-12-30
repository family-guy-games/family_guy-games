"""Pack the user-approved GPT poses. Run with Python + Pillow; no image generation.

Source PNGs remain untouched. Disconnected projectiles are separated from attack
poses; the roach's rear ankles are lowered to plant both feet on the same plane.
"""
from pathlib import Path
import json
import hashlib
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
CELL, COLS = 384, 6
SPECS = [
    ('boxer', '136-v4', ['idle', 'attack', 'defeated'], [554, 537, 510]),
    ('gunner', '137-v4', ['idle', 'attack', 'weak', 'weak-attack', 'defeated'], [656, 502, 584, 472, 580]),
    ('roach', '138-v3', ['idle', 'attack', 'fly', 'defeated'], [661, 589, 530, 650]),
    ('chick', '139-v4', ['idle', 'attack', 'defeated'], [804, 816, 805]),
    ('hen', '140-v4', ['idle', 'attack', 'defeated'], [385, 330, 390]),
    ('berry', '141-v4', ['idle', 'charge', 'throw', 'sweet', 'raise', 'smash', 'burst'], [498, 461, 455, 473, 430, 450, 500]),
    ('berry-sick', '141-sick-v4', ['idle', 'charge', 'throw', 'sweet', 'raise', 'smash', 'burst'], [500, 490, 490, 485, 460, 480, 500]),
]
# Inner faces only: retain the generated tile's thick edge and the holding hands.
# Coordinates are top-left, top-right, bottom-left in the approved source PNG.
FACES = {
    'berry-charge': [[47, 151], [100, 138], [90, 276]],
    'berry-raise': [[180, 40], [305, 36], [131, 167]],
    'berry-smash': [[239, 39], [346, 50], [172, 146]],
    'berry-sick-charge': [[52, 258], [105, 253], [34, 383]],
    'berry-sick-raise': [[141, 43], [229, 43], [141, 184]],
    'berry-sick-smash': [[239, 183], [320, 188], [192, 271]],
}
# Source-space contact plane: sparks and the loose hammer extend below the
# supporting claws/forearm. Keep those effects; do not anchor the body to them.
# Source-image contact height, excluding the sword below the feet/seated body.
# The hen's attack already ends at its feet and keeps the existing crop anchor.
GROUND_Y = {'roach-idle': 793, 'roach-attack': 689, 'roach-defeated': 365,
            'hen-idle': 417, 'hen-defeated': 350}
# Only stretch the rear ankle, then translate the complete claw without changing
# its shape. These rectangles contain the leg and transparent padding, excluding
# hands, hammer, sparks and the other foot. Original approved PNGs stay intact.
REAR_FOOT = {
    'roach-idle': {'box': [190, 610, 400, 800], 'ankle': 690, 'lower': 41},
    'roach-attack': {'box': [280, 612, 448, 670], 'ankle': 628, 'lower': 28,
                     'protect': [280, 612, 310, 620]},
}
# Source-space support positions and half-widths, after the rear-foot correction.
FEET = {'roach-idle': [(285, 793, 77), (632, 793, 79)],
        'roach-attack': [(362, 689, 68), (670, 689, 61)]}


def plant_rear_foot(im, spec):
    left, top, right, bottom = spec['box']
    w, h = right - left, bottom - top
    ankle, lower = spec['ankle'] - top, spec['lower']
    leg = im.crop(spec['box'])
    # The attack's last fingertip overlaps the rectangle's upper-left corner.
    # Keep it fixed while moving the rear ankle behind it.
    protected = spec.get('protect')
    if protected:
        original = im.crop(protected)
        a, b, r, d = protected
        leg.paste((0, 0, 0, 0), (a - left, b - top, r - left, d - top))
    mesh = [((0, 0, w, ankle + lower), (0, 0, 0, ankle, w, ankle, w, 0)),
            ((0, ankle + lower, w, h + lower), (0, ankle, 0, h, w, h, w, ankle))]
    leg = leg.transform((w, h + lower), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)
    im.paste((0, 0, 0, 0), spec['box'])
    if protected:
        im.paste(original, protected)
    im.alpha_composite(leg, (left, top))


entries, provenance = [], []
for family, source, states, heights in SPECS:
    for i, (state, height) in enumerate(zip(states, heights), 1):
        key = f'{family}-{state}'
        path = ROOT / 'approved' / source / f'pose-{i}.png'
        if key == 'roach-fly':
            # V5 bends the elbows and draws the hammer back for a ground slam.
            # Normalize by the head-to-claw span, excluding the raised weapon.
            path = ROOT / 'approved/138-flight-v5.png'
        im = Image.open(path).convert('RGBA')
        if key in REAR_FOOT:
            plant_rear_foot(im, REAR_FOOT[key])
        if key == 'gunner-attack':
            entries.append(('egg', im.crop((45, 252, 202, 377)), 125, None, None))
            ImageDraw.Draw(im).rectangle((0, 258, 199, 377), fill=(0, 0, 0, 0))
        if key == 'gunner-weak-attack':
            entries.append(('stink-egg', im.crop((18, 294, 183, 446)), 152, None, None))
            ImageDraw.Draw(im).rectangle((0, 294, 183, 446), fill=(0, 0, 0, 0))
        if key == 'berry-throw':
            ImageDraw.Draw(im).rectangle((0, 0, 212, im.height), fill=(0, 0, 0, 0))
        if key == 'berry-sick-throw':
            ImageDraw.Draw(im).polygon([(0, 0), (168, 0), (168, 332), (125, 332), (125, 400), (0, 400)], fill=(0, 0, 0, 0))
        # Horizontal foot anchor follows the body, not a long sword, flag or tail.
        anchors = {
            'boxer-idle': 247, 'boxer-attack': 362, 'boxer-defeated': 275,
            'gunner-idle': 395, 'gunner-attack': 450, 'gunner-weak': 430, 'gunner-weak-attack': 468,
            'roach-idle': 445, 'roach-attack': 453, 'roach-fly': 480,
            'chick-idle': 442, 'chick-attack': 455,
            'hen-idle': 299, 'hen-attack': 431, 'hen-defeated': 255,
            'berry-idle': 248, 'berry-charge': 337, 'berry-throw': 495,
            'berry-sick-idle': 237, 'berry-sick-charge': 360, 'berry-sick-throw': 398,
        }
        entries.append((key, im, height, FACES.get(key), anchors.get(key)))
        provenance.append({'frame': key, 'source': str(path.relative_to(ROOT)), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})

atlas = Image.new('RGBA', (CELL * COLS, CELL * ((len(entries) + COLS - 1) // COLS)))
frames = {}
for i, (key, im, height, face, anchor) in enumerate(entries):
    box = im.getbbox()
    cropped = im.crop(box)
    ratio = min((CELL - 16) / cropped.width, (CELL - 16) / cropped.height, 1)
    size = (round(cropped.width * ratio), round(cropped.height * ratio))
    cropped = cropped.resize(size, Image.Resampling.LANCZOS)
    x, y = (i % COLS) * CELL + 8, (i // COLS) * CELL + 8
    atlas.alpha_composite(cropped, (x, y))
    ground = round((GROUND_Y[key] - box[1]) * ratio, 3) if key in GROUND_Y else size[1]
    frames[key] = {'rect': [x, y, *size], 'body': round(height * ratio, 3),
                   'anchor': [round(((anchor if anchor is not None else (box[0] + box[2]) / 2) - box[0]) * ratio, 3), ground]}
    if key in FEET:
        frames[key]['feet'] = [[round((px - box[0]) * ratio, 3), round((py - box[1]) * ratio, 3), round(rx * ratio, 3)]
                               for px, py, rx in FEET[key]]
    if face:
        frames[key]['face'] = [[round((px - box[0]) * ratio, 3), round((py - box[1]) * ratio, 3)] for px, py in face]

atlas.save(ROOT.parent / 'art/monsters.png', optimize=True)
(ROOT.parent / 'src/monster-atlas.js').write_text('// Generated by art-src/pack-approved.py; approved GPT artwork, frame anchors in atlas pixels.\nconst monsterFrames=' + json.dumps(frames, ensure_ascii=False, separators=(',', ':')) + '\n')
(ROOT / 'provenance.json').write_text(json.dumps({'model': 'gpt-image-2', 'quality': 'high', 'approved': '2026-12-29',
    'references': ['art/fringe.png', 'art/fury.png'], 'transparency': 'local chroma key',
    'local_edits': {'roach_rear_foot': REAR_FOOT}, 'frames': provenance}, ensure_ascii=False, indent=2) + '\n')
print(f'Packed {len(frames)} sprites into {atlas.width}x{atlas.height}.')
