#!/usr/bin/env python3
"""Compose la planche direction V1-08D (Kenney CC0 + emplacements écrans)."""
from __future__ import annotations

import json
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    raise SystemExit("Install pillow: pip install pillow")

ROOT = Path(__file__).resolve().parents[1]
KENNEY = ROOT / "assets" / "kingdom" / "kenney"
OUT_REPO = ROOT / "assets" / "art-direction" / "v1-08d-contact-sheet.png"
OUT_STORE = Path("/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/v1-08d-captures/v1-08d-contact-sheet.webp")

CELL = 96
PAD = 12
COLS = 8
files = sorted(KENNEY.glob("*.png"))
rows = (len(files) + COLS - 1) // COLS
header_h = 48
w = COLS * (CELL + PAD) + PAD
h = header_h + rows * (CELL + PAD) + PAD + 120
sheet = Image.new("RGBA", (w, h), (24, 28, 26, 255))
draw = ImageDraw.Draw(sheet)
draw.text((PAD, PAD), "V1-08D Eloria — planche sprites Kenney CC0 (combat, héros, ennemis, bâtiments)", fill=(200, 180, 120))

for i, path in enumerate(files):
    col = i % COLS
    row = i // COLS
    x = PAD + col * (CELL + PAD)
    y = header_h + row * (CELL + PAD)
    try:
        im = Image.open(path).convert("RGBA")
        im = im.resize((CELL, CELL), Image.NEAREST)
        sheet.paste(im, (x, y), im)
        draw.text((x, y + CELL - 14), path.stem[:14], fill=(160, 200, 170))
    except OSError:
        draw.rectangle([x, y, x + CELL, y + CELL], outline=(80, 80, 80))

legend_y = header_h + rows * (CELL + PAD) + PAD
draw.text((PAD, legend_y), "Écrans: BastionSceneArt | CombatFighterArt | HeroPortraitArt | Forge potions", fill=(140, 160, 150))
draw.text((PAD, legend_y + 20), json.dumps({"migration": 34, "licence": "Kenney CC0"}, ensure_ascii=False), fill=(120, 130, 125))

OUT_REPO.parent.mkdir(parents=True, exist_ok=True)
sheet.convert("RGB").save(OUT_REPO, optimize=True)
OUT_STORE.parent.mkdir(parents=True, exist_ok=True)
sheet.convert("RGB").save(OUT_STORE, "WEBP", quality=88)
print(OUT_REPO)
print(OUT_STORE)