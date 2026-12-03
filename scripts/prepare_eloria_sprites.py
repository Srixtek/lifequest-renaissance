#!/usr/bin/env python3
"""V1-10H — découpe Kenney CC0 + wolf OGA, upscale nearest, manifest reproductible."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "kingdom" / "source"
CHAR_SHEET = SRC / "chars_extract" / "Spritesheet" / "roguelikeChar_transparent.png"
WOLF_SHEET = SRC / "pixel_wolf.png"
LEGACY = ROOT / "assets" / "kingdom" / "kenney"
OUT = ROOT / "assets" / "kingdom" / "prepared"
MANIFEST = OUT / "sprite-manifest.json"

CELL = 16
STEP = 17
EXPORT_PX = 64
BOSS_PX = 80


@dataclass
class Entry:
    id: str
    author: str
    source_url: str
    license: str
    origin: str
    transform: str


def crop_char(sheet: Image.Image, row: int, col: int) -> Image.Image:
    x, y = col * STEP, row * STEP
    return sheet.crop((x, y, x + CELL, y + CELL)).copy()


def compose(sheet: Image.Image, row: int, cols: list[int]) -> Image.Image:
    out = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    for col in cols:
        layer = crop_char(sheet, row, col)
        out = Image.alpha_composite(out, layer)
    return out


def trim_and_upscale(im: Image.Image, px: int) -> tuple[Image.Image, dict]:
    bb = im.getbbox()
    if not bb:
        return im.resize((px, px), Image.Resampling.NEAREST), {"bbox": None, "exportPx": px}
    trimmed = im.crop(bb)
    up = trimmed.resize((px, px), Image.Resampling.NEAREST)
    return up, {"bbox": bb, "trimmedSize": trimmed.size, "exportPx": px}


def pick_wolf_frame() -> Image.Image:
    im = Image.open(WOLF_SHEET).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if r > 235 and g > 235 and b > 235:
                px[x, y] = (r, g, b, 0)
    cols, rows = 4, 3
    cw, ch = w // cols, h // rows
    best: tuple[float, Image.Image] | None = None
    for ri in range(rows):
        for ci in range(cols):
            crop = im.crop((ci * cw, ri * ch, (ci + 1) * cw, (ri + 1) * ch))
            bb = crop.getbbox()
            if not bb:
                continue
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            score = tw * th * (1.25 if tw > th else 0.75)
            if best is None or score > best[0]:
                best = (score, crop.crop(bb))
    if best is None:
        raise RuntimeError("wolf frame introuvable")
    return best[1]


def main() -> None:
    if not CHAR_SHEET.is_file():
        raise SystemExit(f"manquant: {CHAR_SHEET} (télécharger Roguelike Characters pack OGA)")
    sheet = Image.open(CHAR_SHEET).convert("RGBA")
    OUT.mkdir(parents=True, exist_ok=True)

    specs: list[tuple[str, Image.Image, int, Entry]] = []

    hero_layers = {
        "hero_ranger": ([0, 14, 20, 35], "Rôdeur — cape légère"),
        "hero_guardian": ([0, 12, 18, 22], "Gardien — armure lourde"),
        "hero_sage": ([0, 11, 19, 24], "Sage — robes"),
        "hero_artisan": ([0, 13, 21, 32], "Artisan — équipement"),
    }
    for name, (cols, note) in hero_layers.items():
        im = compose(sheet, 5, cols)
        specs.append(
            (
                name,
                im,
                EXPORT_PX,
                Entry(
                    id=name,
                    author="Kenney",
                    source_url="https://opengameart.org/content/roguelike-character-pack",
                    license="CC0",
                    origin=f"Spritesheet row5 cols {cols}",
                    transform=f"compose · trim · NEAREST {EXPORT_PX}px · {note}",
                ),
            )
        )

    enemy_cells = [
        ("enemy_thorn_guardian", 7, 47),
        ("enemy_sprite_01", 6, 51),
        ("enemy_sprite_02", 7, 50),
        ("enemy_sprite_03", 8, 50),
        ("enemy_sprite_04", 9, 50),
        ("enemy_sprite_05", 7, 48),
        ("enemy_sprite_06", 6, 40),
        ("enemy_sprite_07", 8, 51),
        ("enemy_sprite_08", 9, 51),
    ]
    for name, row, col in enemy_cells:
        im = crop_char(sheet, row, col)
        specs.append(
            (
                name,
                im,
                EXPORT_PX,
                Entry(
                    id=name,
                    author="Kenney",
                    source_url="https://opengameart.org/content/roguelike-character-pack",
                    license="CC0",
                    origin=f"Spritesheet r{row}c{col}",
                    transform=f"trim · NEAREST {EXPORT_PX}px",
                ),
            )
        )

    wolf_src = pick_wolf_frame()
    specs.append(
        (
            "enemy_mist_wolf",
            wolf_src,
            EXPORT_PX,
            Entry(
                id="enemy_mist_wolf",
                author="OpenGameArt (pixel wolf)",
                source_url="https://opengameart.org/content/pixel-wolf",
                license="CC0",
                origin="pixel_wolf.png frame quadrupède",
                transform=f"trim · NEAREST {EXPORT_PX}px",
            ),
        )
    )
    specs.append(
        (
            "enemy_boss_sprite",
            wolf_src,
            BOSS_PX,
            Entry(
                id="enemy_boss_sprite",
                author="OpenGameArt (pixel wolf)",
                source_url="https://opengameart.org/content/pixel-wolf",
                license="CC0",
                origin="pixel_wolf.png",
                transform=f"trim · NEAREST {BOSS_PX}px — boss campagne",
            ),
        )
    )

    passthrough = [
        "terrain_grass",
        "terrain_path",
        "terrain_tree",
        "building_camp",
        "building_wall",
        "building_tower_restored",
        "building_tower_ruins",
        "building_gate",
        "forge_anvil",
        "arena_floor",
        "combat_backdrop",
        "potion_icon",
        "trophy_icon",
        "forge_flame_icon",
    ]
    for name in passthrough:
        legacy = LEGACY / f"{name}.png"
        if not legacy.is_file():
            continue
        px = 48 if name.startswith("terrain_") or name.startswith("building_") else EXPORT_PX
        im = Image.open(legacy).convert("RGBA")
        specs.append(
            (
                name,
                im,
                px,
                Entry(
                    id=name,
                    author="Kenney",
                    source_url="https://kenney.nl/assets/tiny-dungeon",
                    license="CC0",
                    origin=str(legacy.relative_to(ROOT)),
                    transform=f"legacy 16px · NEAREST {px}px",
                ),
            )
        )

    manifest_entries: list[dict] = []
    for name, raw, px, meta in specs:
        prepared, info = trim_and_upscale(raw, px)
        out_path = OUT / f"{name}.png"
        prepared.save(out_path)
        manifest_entries.append(
            {
                **meta.__dict__,
                "file": str(out_path.relative_to(ROOT)),
                "width": prepared.width,
                "height": prepared.height,
                **info,
            }
        )

    MANIFEST.write_text(json.dumps({"version": "v1-10h", "entries": manifest_entries}, indent=2), encoding="utf-8")
    print(f"prepared {len(manifest_entries)} sprites → {OUT}")
    print(MANIFEST)


if __name__ == "__main__":
    main()