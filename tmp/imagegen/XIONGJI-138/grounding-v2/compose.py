from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 22)
small = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 18)
sheet = Image.new('RGB', (960, 846), '#172237')
d = ImageDraw.Draw(sheet)
for row, state in enumerate(['idle', 'slam']):
    for col, version in enumerate(['before', 'after']):
        im = Image.open(root / f'{version}-{state}.png').crop((545, 395, 775, 580)).resize((460, 370))
        x, y = col * 480 + 10, row * 410 + 38
        sheet.paste(im, (x, y))
        d.text((x + 8, y - 30), ('调整前' if col == 0 else '调整后') + ' · ' + ('站立' if row == 0 else '砸地'), font=font, fill='white')
d.text((18, 822), '同一游戏场景 · 两倍放大 · 后脚落点与分脚接触阴影', font=small, fill='#bdcadd')
sheet.save(root / 'grounding-comparison.png')

states = [('idle', '待机'), ('takeoff', '起跳蓄势'), ('land', '落地恢复'), ('slam', '砸地'), ('air', '真实腾空'), ('defeated', '倒地')]
sheet = Image.new('RGB', (1350, 568), '#172237')
d = ImageDraw.Draw(sheet)
for row, suffix in enumerate(['', '-right']):
    for col, (state, label) in enumerate(states):
        shift = (-54 if row else 54) if state == 'defeated' else 0
        im = Image.open(root / f'after-{state}{suffix}.png').crop((548 + shift, 332, 768 + shift, 582))
        x, y = col * 225, row * 282 + 30
        sheet.paste(im, (x, y))
        d.text((x + 9, y - 26), ('向左 · ' if row == 0 else '向右 · ') + label, font=small, fill='white')
sheet.save(root / 'grounding-states.png')
