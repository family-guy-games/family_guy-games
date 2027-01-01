"""Pack the recorded GPT poses. Run with Python + Pillow; no image generation.

Source PNGs remain untouched. Disconnected projectiles are separated from attack
poses; the roach's rear ankles are lowered to plant both feet on the same plane.
"""
from pathlib import Path
import json
import hashlib
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
CELL, COLS = 384, 4
SPECS = [
    ('gunner', 'egg-gunner', ['idle', 'attack', 'weak-idle', 'weak-attack', 'defeated'], [656, 502, 584, 472, 580]),
    ('roach', 'hammer-roach', ['idle', 'slam', 'leap', 'defeated'], [661, 589, 530, 650]),
    ('hen', 'yingji-lieutenant', ['idle', 'attack', 'defeated'], [385, 330, 390]),
    ('hen-rage', 'yingji-lieutenant/rage', ['idle', 'attack', 'rain'], [800, 820, 760]),
    ('berry', 'mahjong-berry/normal', ['idle', 'charge', 'throw', 'sweet', 'raise', 'smash', 'burst'], [498, 461, 455, 473, 430, 450, 500]),
    ('berry-sick', 'mahjong-berry/sick', ['idle', 'charge', 'throw', 'sweet', 'raise', 'smash', 'burst'], [500, 490, 490, 485, 460, 480, 500]),
]
MONSTERS = {
    'egg-gunner': ('呕蛋炮手', 'XIONGJI-137', 'gunner'),
    'hammer-roach': ('大力螂', 'XIONGJI-138', 'roach'),
    'yingji-lieutenant': ('赢叽副官', 'XIONGJI-140', 'hen'),
    'mahjong-berry': ('爆浆麻将莓', 'XIONGJI-141', 'berry'),
}
# Keep combat frame keys stable; source filenames describe the actual action.
FRAME_STATES = {'gunner-weak-idle': 'gunner-weak', 'roach-slam': 'roach-attack', 'roach-leap': 'roach-fly'}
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
            'hen-idle': 417, 'hen-defeated': 350,
            'hen-rage-idle': 911, 'hen-rage-attack': 906, 'hen-rage-rain': 961}
# Source-space blade-only region for runtime sword afterimages.
BLADES = {'hen-rage-attack': [14, 530, 582, 35]}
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


atlases = {name: [] for name in MONSTERS}
provenance = {name: [] for name in MONSTERS}
for family, source, states, heights in SPECS:
    monster = source.split('/')[0]
    entries = atlases[monster]
    for state, height in zip(states, heights):
        key = FRAME_STATES.get(f'{family}-{state}', f'{family}-{state}')
        path = ROOT / 'monsters' / source / f'{state}.png'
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
            'gunner-idle': 395, 'gunner-attack': 450, 'gunner-weak': 430, 'gunner-weak-attack': 468,
            'roach-idle': 445, 'roach-attack': 453, 'roach-fly': 480,
            'hen-idle': 299, 'hen-attack': 431, 'hen-defeated': 255,
            'hen-rage-idle': 590, 'hen-rage-attack': 985, 'hen-rage-rain': 500,
            'berry-idle': 248, 'berry-charge': 337, 'berry-throw': 495,
            'berry-sick-idle': 237, 'berry-sick-charge': 360, 'berry-sick-throw': 398,
        }
        entries.append((key, im, height, FACES.get(key), anchors.get(key)))
        version = 'V3' if family == 'roach' or state == 'burst' else 'V4'
        if key == 'roach-fly':
            version = 'V6'
        if family == 'hen-rage':
            version = 'blood-rage V1'
        provenance[monster].append({'action': state, 'frame': key, 'version': version,
            'source': str(path.relative_to(ROOT / 'monsters' / monster)),
            'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})

frames = {}
for monster, entries in atlases.items():
    name, issue, asset = MONSTERS[monster]
    # Preserve the original hen's three cells and append rage on a second row.
    cols = 3 if monster == 'yingji-lieutenant' else min(COLS, len(entries))
    atlas = Image.new('RGBA', (CELL * cols, CELL * ((len(entries) + cols - 1) // cols)))
    for i, (key, im, height, face, anchor) in enumerate(entries):
        box = im.getbbox()
        cropped = im.crop(box)
        ratio = min((CELL - 16) / cropped.width, (CELL - 16) / cropped.height, 1)
        size = (round(cropped.width * ratio), round(cropped.height * ratio))
        cropped = cropped.resize(size, Image.Resampling.LANCZOS)
        x, y = (i % cols) * CELL + 8, (i // cols) * CELL + 8
        atlas.alpha_composite(cropped, (x, y))
        ground = round((GROUND_Y[key] - box[1]) * ratio, 3) if key in GROUND_Y else size[1]
        frames[key] = {'atlas': asset, 'rect': [x, y, *size], 'body': round(height * ratio, 3),
                       'anchor': [round(((anchor if anchor is not None else (box[0] + box[2]) / 2) - box[0]) * ratio, 3), ground]}
        if key in FEET:
            frames[key]['feet'] = [[round((px - box[0]) * ratio, 3), round((py - box[1]) * ratio, 3), round(rx * ratio, 3)]
                                   for px, py, rx in FEET[key]]
        if face:
            frames[key]['face'] = [[round((px - box[0]) * ratio, 3), round((py - box[1]) * ratio, 3)] for px, py in face]
        if key in BLADES:
            bx, by, bw, bh = BLADES[key]
            frames[key]['blade'] = [round((bx - box[0]) * ratio, 3), round((by - box[1]) * ratio, 3),
                                    round(bw * ratio, 3), round(bh * ratio, 3)]
    out = ROOT.parent / 'art/monsters' / monster / 'atlas.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(out, optimize=True)
    manifest = {'id': monster, 'name': name, 'issue': issue, 'model': 'gpt-image-2', 'quality': 'high',
        'approved': '2026-12-29', 'references': ['../../../art/fringe.png', '../../../art/fury.png'],
        'transparency': 'local chroma key', 'rebuild': 'python3 art-src/rebuild.py (from level directory)',
        'atlas': {'path': f'../../../art/monsters/{monster}/atlas.png', 'size': list(atlas.size),
                  'sha256': hashlib.sha256(out.read_bytes()).hexdigest()},
        'poses': provenance[monster], 'frames': {key: frames[key] for key, *_ in entries}}
    if monster == 'hammer-roach':
        manifest['local_edits'] = {'rear_foot': REAR_FOOT}
    if monster == 'egg-gunner':
        manifest['projectiles'] = {'egg': 'attack.png', 'stink-egg': 'weak-attack.png'}
    if monster == 'yingji-lieutenant':
        # Approval of V4 does not imply the new artwork has been user-reviewed.
        manifest['approved'] = {'normal_V4': '2026-12-29', 'blood_rage_V1': None}
        manifest['blood_rage'] = {'version': 'V1', 'created': '2026-12-31',
            'status': 'generated for requested local preview', 'model': 'gpt-image-2', 'quality': 'high',
            'method': 'local-imagegen CLI edit', 'references': ['idle.png', 'attack.png'],
            'generated': 'rage/generated.png', 'prompt': 'rage/prompt.txt',
            'prepare': 'rage/prepare.py', 'size': [3072, 1024],
            'transparency': 'local magenta chroma key; not native alpha',
            'local_edits': 'attack blade extended 320px; body, hand and guard unchanged',
            'body_scale': {'idle': 800, 'attack': 820, 'rain': 760},
            'ground_y': {'idle': 911, 'attack': 906, 'rain': 961}}
    (ROOT / 'monsters' / monster / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    print(f'{name}: {len(entries)} sprites, {atlas.width}x{atlas.height}.')

(ROOT.parent / 'src/monster-atlas.js').write_text('// Generated by art-src/pack-approved.py; GPT artwork provenance in manifests, frame anchors in atlas pixels.\nconst monsterFrames=' + json.dumps(frames, ensure_ascii=False, separators=(',', ':')) + '\n')
