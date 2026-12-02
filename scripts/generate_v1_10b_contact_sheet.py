#!/usr/bin/env python3
"""Planche contact V1-10B — Kenney + game-icons + aperçu Lucide (labels)."""
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    raise SystemExit("pip install Pillow")

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "art-direction" / "v1-10b-contact-sheet.png"
GAME = ROOT / "assets" / "game-icons"
KENNEY = ROOT / "assets" / "kingdom" / "kenney"


def load_thumb(path: Path, size: int = 64) -> Image.Image:
    if path.suffix.lower() == ".svg":
        # Pillow ne lit pas SVG — placeholder gris
        img = Image.new("RGBA", (size, size), (40, 44, 52, 255))
        return img
    img = Image.open(path).convert("RGBA")
    img.thumbnail((size, size), Image.Resampling.NEAREST)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, (size - img.height) // 2))
    return canvas


def main() -> None:
    cell = 96
    pad = 12
    cols = 6
    rows_game = max(1, len(list(GAME.glob("*.svg"))))
    rows_kenney = 3
    rows = rows_game + rows_kenney + 1
    w = cols * (cell + pad) + pad
    h = rows * (cell + pad) + pad + 40
    sheet = Image.new("RGB", (w, h), (18, 22, 28))
    draw = ImageDraw.Draw(sheet)
    draw.text((pad, 8), "V1-10B — game-icons (CC BY 3.0) + Kenney (CC0)", fill=(212, 168, 67))

    y = 40
    x0 = pad
    for i, svg in enumerate(sorted(GAME.glob("*.svg"))):
        col = i % cols
        row = i // cols
        x = x0 + col * (cell + pad)
        yy = y + row * (cell + pad)
        thumb = load_thumb(svg, cell - 16)
        sheet.paste(thumb, (x + 8, yy + 8), thumb if thumb.mode == "RGBA" else None)
        draw.text((x, yy + cell - 14), svg.stem[:14], fill=(200, 200, 200))

    y += ((rows_game + cols - 1) // cols) * (cell + pad) + pad
    draw.text((pad, y - 28), "Kenney samples", fill=(120, 180, 120))
    kenney = list(KENNEY.glob("*.png"))[: cols * rows_kenney]
    for i, png in enumerate(kenney):
        col = i % cols
        row = i // cols
        x = x0 + col * (cell + pad)
        yy = y + row * (cell + pad)
        thumb = load_thumb(png, cell - 8)
        sheet.paste(thumb, (x + 4, yy + 4), thumb)
        draw.text((x, yy + cell - 12), png.stem[:12], fill=(180, 180, 180))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT)
    print("wrote", OUT)


if __name__ == "__main__":
    main()