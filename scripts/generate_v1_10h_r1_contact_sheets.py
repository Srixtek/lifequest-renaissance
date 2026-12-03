#!/usr/bin/env python3
"""V1-10H-R1 — quatre planches contact (héros, ennemis, bâtiments, équipement)."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PREP = ROOT / "assets" / "kingdom" / "prepared"
ART = ROOT / "assets" / "art-direction"
MICRO = ROOT / "assets" / "kingdom" / "source" / "micro_extract" / "Tiles" / "Colored"

CELL = 72
PAD = 10
BG = (18, 24, 22, 255)
LABEL = (150, 180, 165)
TITLE = (212, 168, 67)


def sheet(
    title: str,
    items: list[tuple[str, Path]],
    out_name: str,
    *,
    cols: int = 6,
) -> Path:
    rows = max(1, (len(items) + cols - 1) // cols)
    w = cols * (CELL + PAD) + PAD
    h = PAD + 36 + rows * (CELL + PAD + 16) + PAD
    canvas = Image.new("RGBA", (w, h), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text((PAD, PAD), title, fill=TITLE)
    y0 = PAD + 28
    for i, (label, path) in enumerate(items):
        col, row = i % cols, i // cols
        x = PAD + col * (CELL + PAD)
        y = y0 + row * (CELL + PAD + 16)
        if path.is_file():
            im = Image.open(path).convert("RGBA")
            thumb = im.resize((CELL, CELL), Image.Resampling.NEAREST)
            canvas.paste(thumb, (x, y), thumb)
        else:
            draw.rectangle((x, y, x + CELL, y + CELL), outline=(80, 80, 80))
        draw.text((x, y + CELL + 2), label[:20], fill=LABEL)
    out = ART / out_name
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out, optimize=True)
    return out


def main() -> None:
    heroes = [
        ("rodeur", PREP / "hero_ranger.png"),
        ("gardien", PREP / "hero_guardian.png"),
        ("sage", PREP / "hero_sage.png"),
        ("artisan", PREP / "hero_artisan.png"),
    ]
    enemies = [
        ("mist_wolf", PREP / "enemy_mist_wolf.png"),
        ("boss", PREP / "enemy_boss_sprite.png"),
        ("thorn", PREP / "enemy_thorn_guardian.png"),
    ] + [(f"sprite_{i:02d}", PREP / f"enemy_sprite_{i:02d}.png") for i in range(1, 9)]
    buildings = [
        ("grass", PREP / "terrain_grass.png"),
        ("path", PREP / "terrain_path.png"),
        ("tree", PREP / "terrain_tree.png"),
        ("camp", PREP / "building_camp.png"),
        ("wall", PREP / "building_wall.png"),
        ("tower_ok", PREP / "building_tower_restored.png"),
        ("tower_ruin", PREP / "building_tower_ruins.png"),
        ("gate", PREP / "building_gate.png"),
        ("anvil", PREP / "forge_anvil.png"),
        ("arena", PREP / "arena_floor.png"),
        ("backdrop", PREP / "combat_backdrop.png"),
    ]
    equipment = [
        ("potion", PREP / "potion_icon.png"),
        ("trophy", PREP / "trophy_icon.png"),
        ("forge_flame", PREP / "forge_flame_icon.png"),
        ("sword", MICRO / "tile_0062.png"),
        ("axe", MICRO / "tile_0063.png"),
        ("bow", MICRO / "tile_0039.png"),
        ("shield", MICRO / "tile_0091.png"),
        ("boots", MICRO / "tile_0042.png"),
        ("ring", MICRO / "tile_0079.png"),
        ("helm", MICRO / "tile_0038.png"),
        ("staff", MICRO / "tile_0065.png"),
        ("red_potion", MICRO / "tile_0119.png"),
    ]

    paths = [
        sheet("V1-10H-R1 — Héros (4 classes)", heroes, "v1-10h-r1-heroes.png"),
        sheet("V1-10H-R1 — Créatures campagne", enemies, "v1-10h-r1-enemies.png", cols=4),
        sheet("V1-10H-R1 — Architecture & terrain", buildings, "v1-10h-r1-buildings.png", cols=4),
        sheet("V1-10H-R1 — Accessoires & équipement", equipment, "v1-10h-r1-equipment.png", cols=4),
    ]
    for p in paths:
        print(p)


if __name__ == "__main__":
    main()