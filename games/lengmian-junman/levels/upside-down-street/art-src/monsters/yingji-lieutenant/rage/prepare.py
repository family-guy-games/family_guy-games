"""Extract three blood-rage poses from the GPT Image 2 magenta source.

Run with Python + Pillow. This is local chroma key, not native model alpha.
Keep the complete 1024px cells so all authored anchors remain reproducible.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
source = Image.open(ROOT / 'generated.png').convert('RGB')
assert source.size == (3072, 1024)
for index, pose in enumerate(['idle', 'attack', 'rain']):
    image = source.crop((index * 1024, 0, (index + 1) * 1024, 1024))
    pixels = []
    for r, g, b in image.getdata():
        # Magenta has both red AND blue excess. Crimson rims, orange feet,
        # ivory feathers and the brown/violet hair shadows remain opaque.
        excess = min(r, b) - g
        alpha = round(255 * (1 - min(1, max(0, (excess - 45) / 105))))
        if alpha < 8:
            pixels.append((0, 0, 0, 0))
            continue
        if alpha < 255:
            a = alpha / 255
            # Unmix the magenta screen from the antialiased edge.
            r = round(max(0, min(255, (r - 240 * (1 - a)) / a)))
            g = round(max(0, min(255, g / a)))
            b = round(max(0, min(255, (b - 240 * (1 - a)) / a)))
        pixels.append((r, g, b, alpha))
    result = Image.new('RGBA', image.size)
    result.putdata(pixels)
    if pose == 'attack':
        # The model shortened the thrusting rapier. Extend only the straight
        # blade to match the normal attack's visible reach at the body scale;
        # the head, belly, wing, hand, guard and feet are never stretched.
        blade_box = (14, 530, 276, 565)
        blade = result.crop(blade_box)
        result.paste((0, 0, 0, 0), blade_box)
        extended = Image.new('RGBA', (1344, 1024))
        extended.alpha_composite(result, (320, 0))
        extended.alpha_composite(blade.resize((582, 35), Image.Resampling.LANCZOS), (14, 530))
        result = extended
    result.save(ROOT / f'{pose}.png', optimize=True)
    print(pose, result.getbbox())
