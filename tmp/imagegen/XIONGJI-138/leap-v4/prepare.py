"""Remove the chroma background and make review boards; never synthesize artwork."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib, json

root = Path(__file__).resolve().parent
level = root.parents[3] / 'games/lengmian-junman/levels/upside-down-street'
im = Image.open(root / 'generated.png').convert('RGBA')
pixels = []
for r, g, b, _ in im.getdata():
    excess = g - max(r, b)
    alpha = round(255 * (1 - min(1, max(0, (excess - 20) / 100))))
    pixels.append((r, min(g, max(r, b)) if excess > 20 else g, b, alpha))
im.putdata(pixels)
im.save(root / 'fly-transparent.png')
im.save(level / 'art-src/approved/138-flight-v4.png')
old = Image.open(level / 'art-src/approved/138-v3/pose-3.png').convert('RGBA')
font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 27)
for theme, bg, fg in [('dark', '#211c2d', '#fff0dc'), ('light', '#ece4d7', '#2a2033')]:
    board = Image.new('RGBA', (1440, 880), bg)
    draw = ImageDraw.Draw(board)
    draw.text((35, 20), '大力螂 · 飞跃双臂修正（生成图对比，非游戏截图）', font=font, fill=fg)
    for i, (sprite, title) in enumerate([(old, '修改前：两条手臂集中在同侧'), (im, '修改后：左右肩各一臂，双手举锤')]):
        draw.text((i * 720 + 35, 75), title, font=font, fill=fg)
        sprite = sprite.crop(sprite.getbbox())
        sprite.thumbnail((670, 720), Image.Resampling.LANCZOS)
        board.alpha_composite(sprite, (i * 720 + (720 - sprite.width)//2, 135))
    board.convert('RGB').save(root / f'preview-{theme}.png')
sources = ['art-src/approved/138-v3/pose-3.png', 'art/fringe.png', 'art/fury.png']
(root / 'record.json').write_text(json.dumps({
    'tool': 'imagegen CLI edit', 'model': 'gpt-image-2', 'quality': 'high', 'size': '1024x1024',
    'prompt': 'prompt.txt', 'references': sources,
    'original': 'generated.png', 'transparent': 'fly-transparent.png',
    'runtime_source': 'art-src/approved/138-flight-v4.png',
    'transparency': 'local green chroma key; prepare.py',
    'sha256': hashlib.sha256((root / 'generated.png').read_bytes()).hexdigest()
}, ensure_ascii=False, indent=2) + '\n')
print('Prepared transparent sprite and two review boards:', im.getbbox())
