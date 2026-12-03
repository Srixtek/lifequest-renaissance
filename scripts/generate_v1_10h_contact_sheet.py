#!/usr/bin/env python3
"""Planche contact V1-10H — images préparées (pas seulement les noms)."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PREP = ROOT / "assets" / "kingdom" / "prepared"
OUT = ROOT / "assets" / "art-direction" / "v1-10h-prepared-contact-sheet.png"

CELL = 72
PAD = 10
COLS = 6

def main() -> None:
    files = sorted(PREP.glob("*.png"))
    files = [f for f in files if f.name != "sprite-manifest.json"]
    rows = (len(files) + COLS - 1) // COLS
    w = COLS * (CELL + PAD) + PAD
    h = PAD + 36 + rows * (CELL + PAD + 14) + PAD
    sheet = Image.new("RGBA", (w, h), (18, 24, 22, 255))
    draw = ImageDraw.Draw(sheet)
    draw.text((PAD, PAD), "V1-10H Eloria — sprites préparés (64px nearest-neighbor)", fill=(212, 168, 67))
    y0 = PAD + 28
    for i, path in enumerate(files):
        col, row = i % COLS, i // COLS
        x = PAD + col * (CELL + PAD)
        y = y0 + row * (CELL + PAD + 14)
        im = Image.open(path).convert("RGBA")
        thumb = im.resize((CELL, CELL), Image.Resampling.NEAREST)
        sheet.paste(thumb, (x, y), thumb)
        draw.text((x, y + CELL + 2), path.stem[:18], fill=(150, 180, 165))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(OUT, optimize=True)
    print(OUT)

if __name__ == "__main__":
    main()