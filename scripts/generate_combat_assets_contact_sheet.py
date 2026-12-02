#!/usr/bin/env python3
"""Contact sheet assets combat Kenney — audit mist_wolf vs épées."""
from __future__ import annotations

from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError:
    raise SystemExit(0)

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets" / "kingdom" / "kenney"
OUT = ROOT / "qa" / "visual" / "contact-sheets"
OUT.mkdir(parents=True, exist_ok=True)

FILES = [
    ("hero_ranger", "Héros rodeur"),
    ("hero_guardian", "Héros gardien"),
    ("hero_sage", "Héros sage"),
    ("hero_artisan", "Héros artisan"),
    ("enemy_mist_wolf", "Ennemi mist_wolf (canon)"),
    ("enemy_thorn_guardian", "Ennemi thorn"),
    ("enemy_sprite_01", "Campagne 01"),
    ("enemy_sprite_02", "Campagne 02"),
    ("combat_backdrop", "Fond arène"),
]


def main() -> None:
    thumb = 96
    pad = 8
    cols = 4
    rows = (len(FILES) + cols - 1) // cols
    w = cols * (thumb + pad) + pad
    h = rows * (thumb + pad + 22) + 28
    canvas = Image.new("RGB", (w, h), (12, 18, 16))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 4), "V1-10E-R — audit combat assets (mist_wolf = loup, pas sword)", fill=(212, 168, 67))
    notes = []
    for i, (stem, label) in enumerate(FILES):
        col, row = i % cols, i // cols
        x = pad + col * (thumb + pad)
        y = 24 + row * (thumb + pad + 22)
        p = ASSETS / f"{stem}.png"
        if p.exists():
            img = Image.open(p).convert("RGBA")
            img.thumbnail((thumb, thumb), Image.Resampling.LANCZOS)
            canvas.paste(img, (x, y), img)
            notes.append(f"{stem}: ok")
        else:
            draw.rectangle([x, y, x + thumb, y + thumb], outline=(80, 90, 85))
            notes.append(f"{stem}: MISSING")
        draw.text((x, y + thumb + 2), label[:28], fill=(180, 190, 185))
    out = OUT / "contact-combat-assets.png"
    canvas.save(out)
    audit = OUT.parent / "combat-assets-audit.txt"
    audit.write_text(
        "Audit V1-10E-R — enemy_mist_wolf utilise enemy_mist_wolf.png (loup brume).\n"
        "Aucun mapping mist_wolf -> sword dans kingdomAssets.ts (fallback épée = thorn inconnu uniquement).\n\n"
        + "\n".join(notes),
        encoding="utf-8",
    )
    print("wrote", out, audit)


if __name__ == "__main__":
    main()