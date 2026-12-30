"""Remove the chroma background and make review boards; never synthesize artwork."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib, json

root = Path(__file__).resolve().parent
level = root.parents[3] / 'games/lengmian-junman/levels/upside-down-street'
im = Image.open(root / 'generated-refined.png').convert('RGBA')
pixels = []
for r, g, b, _ in im.getdata():
    excess = g - max(r, b)
    alpha = round(255 * (1 - min(1, max(0, (excess - 20) / 100))))
    pixels.append((r, min(g, max(r, b)) if excess > 20 else g, b, alpha))
im.putdata(pixels)
im.save(root / 'fly-transparent.png')
im.save(level / 'art-src/approved/138-flight-v6.png')
old = Image.open(level / 'art-src/approved/138-flight-v5.png').convert('RGBA')
font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 27)
for theme, bg, fg in [('dark', '#211c2d', '#fff0dc'), ('light', '#ece4d7', '#2a2033')]:
    board = Image.new('RGBA', (1440, 880), bg)
    draw = ImageDraw.Draw(board)
    draw.text((35, 20), '大力螂 · 飞跃长柄锤与错开握持（生成图对比，非游戏截图）', font=font, fill=fg)
    for i, (sprite, title) in enumerate([(old, 'V5：锤柄短，双手靠在一起'), (im, 'V6：加长锤柄，双手错开握持')]):
        draw.text((i * 720 + 35, 75), title, font=font, fill=fg)
        sprite = sprite.crop(sprite.getbbox())
        sprite.thumbnail((670, 720), Image.Resampling.LANCZOS)
        board.alpha_composite(sprite, (i * 720 + (720 - sprite.width)//2, 135))
    board.convert('RGB').save(root / f'preview-{theme}.png')
# Same source-space crop and scale for both versions, to compare actual grip spacing.
detail = Image.new('RGBA', (1440, 650), '#ece4d7')
draw = ImageDraw.Draw(detail)
draw.text((35, 20), '锤柄与握距细节 · 相同裁切与缩放（生成图）', font=font, fill='#2a2033')
for i, (sprite, label) in enumerate([(old, 'V5：双手相邻'), (im, 'V6：沿柄错开，中间露出木柄')]):
    draw.text((i * 720 + 35, 75), label, font=font, fill='#2a2033')
    crop = sprite.crop((270, 15, 790, 390)).resize((676, 488), Image.Resampling.LANCZOS)
    detail.alpha_composite(crop, (i * 720 + 22, 130))
detail.convert('RGB').save(root / 'grip-detail.png')
sources = ['art-src/approved/138-flight-v5.png', 'art/fringe.png', 'art/fury.png']
(root / 'record.json').write_text(json.dumps({
    'tool': 'imagegen CLI edit', 'model': 'gpt-image-2', 'quality': 'high', 'size': '1024x1024',
    'date': '2026-12-30',
    'request': '加长飞跃锤柄，让双手沿柄错开，同时保留蓄力下砸姿态',
    'input_roles': ['edit target: V5 airborne pose', 'style reference: normal boss', 'style reference: enraged boss'],
    'augment': False,
    'prompt': 'prompt-refined.txt', 'references': sources,
    'original': 'generated-refined.png', 'transparent': 'fly-transparent.png',
    'attempts': [
        {'prompt': 'prompt.txt', 'output': 'generated.png', 'selected': False,
         'reason': '锤柄过长，下手移到胸前，偏离原来的后引蓄力姿态'},
        {'prompt': 'prompt-refined.txt', 'output': 'generated-refined.png', 'selected': True},
    ],
    'runtime_source': 'art-src/approved/138-flight-v6.png',
    'transparency': 'local green chroma key; prepare.py',
    'normalization': {'source_head_to_claw_height': 530, 'source_horizontal_anchor': 480},
    'runtime_sha256': hashlib.sha256((root / 'fly-transparent.png').read_bytes()).hexdigest(),
    'sha256': hashlib.sha256((root / 'generated-refined.png').read_bytes()).hexdigest()
}, ensure_ascii=False, indent=2) + '\n')
print('Prepared transparent sprite and two review boards:', im.getbbox())
