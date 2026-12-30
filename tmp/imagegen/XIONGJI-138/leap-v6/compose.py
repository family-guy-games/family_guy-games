"""Arrange actual game screenshots for review (no game artwork is painted)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
board = Image.new('RGB', (1440, 1395), '#211c2d')
draw = ImageDraw.Draw(board)
font = ImageFont.truetype('/System/Library/Fonts/PingFang.ttc', 24)
draw.text((28, 16), '大力螂 · V6 实机飞跃砸地（左右朝向）', font=font, fill='#fff0dc')
for row, (phase, label) in enumerate([('warning', '锁定落点 / 0.6 秒预警'), ('air', '长柄错握 / 保持下砸蓄力'), ('impact', '着地命中 / 伤害 21')]):
    y = 60 + row * 440
    draw.text((28, y), label, font=font, fill='#ffb65f')
    for col, direction in enumerate([-1, 1]):
        shot = Image.open(root / f'game-{direction}-{phase}.png')
        shot = shot.resize((704, 396), Image.Resampling.LANCZOS)
        board.paste(shot, (8 + col * 720, y + 30))
board.save(root / 'game-states.png')
