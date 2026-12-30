"""Compose review boards from generated PNGs. Does not draw game assets."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FONT_PATH = "/System/Library/Fonts/PingFang.ttc"


def font(size):
    return ImageFont.truetype(FONT_PATH, size)


def fit(image, width, height):
    result = image.copy()
    result.thumbnail((width, height), Image.Resampling.LANCZOS)
    return result


def place(board, sprite, box):
    left, top, right, bottom = box
    thumb = fit(sprite, right - left, bottom - top)
    board.alpha_composite(thumb, (left + (right - left - thumb.width) // 2,
                                  top + (bottom - top - thumb.height) // 2))


def main():
    sprites = {pose: Image.open(ROOT / f"{pose}-transparent.png").convert("RGBA")
               for pose in ("idle", "attack")}
    records = {}
    for pose, sprite in sprites.items():
        alpha = sprite.getchannel("A")
        hist = alpha.histogram()
        bbox = alpha.getbbox()
        records[pose] = {
            "size": list(sprite.size), "mode": sprite.mode,
            "alpha_range": list(alpha.getextrema()), "visible_bbox": list(bbox),
            "transparent_pixels": hist[0], "opaque_pixels": hist[255],
            "partially_transparent_pixels": sum(hist[1:255]),
            "transparent_border": all(alpha.crop(box).getextrema() == (0, 0) for box in [
                (0, 0, sprite.width, 1),
                (0, sprite.height-1, sprite.width, sprite.height),
                (0, 0, 1, sprite.height),
                (sprite.width-1, 0, sprite.width, sprite.height)]),
        }
        assert hist[0] > 0 and hist[255] > 0, f"Missing alpha cutout: {pose}"
        assert records[pose]["transparent_border"], f"Sprite reaches image boundary: {pose}"

    for theme, bg, fg, muted in [
        ("dark", "#201c2b", "#fff1da", "#c8bdcf"),
        ("light", "#f1e9dc", "#302430", "#655568"),
    ]:
        board = Image.new("RGBA", (1600, 1050), bg)
        draw = ImageDraw.Draw(board)
        draw.text((48, 28), "蟑螂肌肉男 · 画风确认样稿", font=font(38), fill=fg)
        draw.text((48, 82), "XIONGJI-138  /  GPT Image 2  /  参考：关卡 Boss 原图", font=font(20), fill=muted)
        for i, (pose, label) in enumerate([("idle", "待机"), ("attack", "攻击 · 重锤砸地")]):
            left = i * 800
            draw.text((left + 48, 135), label, font=font(28), fill=fg)
            place(board, sprites[pose], (left + 24, 176, left + 776, 865))
            thumb = fit(sprites[pose].crop(sprites[pose].getbbox()), 240, 154)
            board.alpha_composite(thumb, (left + 80, 882))
            draw.text((left + 350, 914), "缩小可读性检查", font=font(22), fill=fg)
            draw.text((left + 350, 950), "图像合成预览，非游戏截图", font=font(18), fill=muted)
        board.convert("RGB").save(ROOT / f"preview-{theme}.png")

    boss = Image.open(ROOT / "boss-reference.png").convert("RGBA").crop((0, 512, 512, 1024))
    comparison = Image.new("RGBA", (1800, 720), "#201c2b")
    draw = ImageDraw.Draw(comparison)
    draw.text((40, 25), "Boss 参考与本次样稿对照", font=font(36), fill="#fff1da")
    for i, (picture, label) in enumerate([
        (boss, "Boss 原图局部（未重绘）"),
        (sprites["idle"], "蟑螂肌肉男 · 待机"),
        (sprites["attack"], "蟑螂肌肉男 · 砸地"),
    ]):
        left = i * 600
        draw.text((left + 30, 90), label, font=font(25), fill="#f1e9dc")
        place(comparison, picture, (left + 20, 145, left + 580, 685))
    comparison.convert("RGB").save(ROOT / "preview-reference.png")
    (ROOT / "validation.json").write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(records, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
