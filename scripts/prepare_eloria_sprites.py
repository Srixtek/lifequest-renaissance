#!/usr/bin/env python3
"""V1-10H-R1 — découpe explicite Kenney Micro + personnages OGA, upscale nearest, manifest."""
from __future__ import annotations

import hashlib
import json
import zipfile
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "assets" / "kingdom" / "source"
CHAR_SHEET = SRC / "chars_extract" / "Spritesheet" / "roguelikeChar_transparent.png"
MICRO = SRC / "micro_extract" / "Tiles" / "Colored"
MICRO_ZIP = SRC / "kenney_microroguelike.zip"
CHAR_ZIP = SRC / "kenney_roguelike_characters.zip"
OUT = ROOT / "assets" / "kingdom" / "prepared"
MANIFEST = OUT / "sprite-manifest.json"

CELL = 16
STEP = 17
EXPORT_PX = 64
BOSS_PX = 80
TERRAIN_PX = 48


@dataclass
class Entry:
    id: str
    author: str
    source_url: str
    license: str
    origin: str
    transform: str
    semantic: str = ""


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def crop_char(sheet: Image.Image, row: int, col: int) -> Image.Image:
    x, y = col * STEP, row * STEP
    return sheet.crop((x, y, x + CELL, y + CELL)).copy()


def compose(sheet: Image.Image, row: int, cols: list[int]) -> Image.Image:
    out = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    for col in cols:
        layer = crop_char(sheet, row, col)
        out = Image.alpha_composite(out, layer)
    return out


def load_micro_tile(index: int) -> Image.Image:
    path = MICRO / f"tile_{index:04d}.png"
    if not path.is_file():
        raise SystemExit(f"tuile micro manquante: {path} (extraire kenney_microroguelike.zip)")
    return Image.open(path).convert("RGBA")


def pixel_grass_16() -> Image.Image:
    """Pastille d'herbe 16×16 — original minimal si aucune tuile herbe dédiée."""
    palette = {
        (0, 0): (72, 132, 72),
        (1, 0): (88, 148, 80),
        (2, 0): (72, 132, 72),
        (3, 0): (64, 120, 64),
    }
    im = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    px = im.load()
    for y in range(CELL):
        for x in range(CELL):
            base = palette.get((x % 4, y % 2), (72, 132, 72))
            if y >= 12 and x % 5 == 0:
                base = (56, 104, 56)
            px[x, y] = (*base, 255)
    return im


def trim_and_upscale(im: Image.Image, px: int, *, feet: bool = True) -> tuple[Image.Image, dict]:
    bb = im.getbbox()
    if not bb:
        up = im.resize((px, px), Image.Resampling.NEAREST)
        return up, {"bbox": None, "exportPx": px, "scaleInt": 1}
    trimmed = im.crop(bb)
    tw, th = trimmed.size
    scale = max(1, min(px // tw, px // th, 4))
    nw, nh = tw * scale, th * scale
    up = trimmed.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    ox = (px - nw) // 2
    oy = (px - nh) if feet else (px - nh) // 2
    canvas.paste(up, (ox, oy), up)
    return canvas, {
        "bbox": list(bb),
        "trimmedSize": [tw, th],
        "exportPx": px,
        "scaleInt": scale,
        "alignFeet": feet,
    }


def ensure_kenney_sources_extracted() -> None:
    """Extrait les zips Kenney versionnés si chars_extract / micro_extract absents."""
    if not MICRO.is_dir():
        if not MICRO_ZIP.is_file():
            raise SystemExit(f"manquant: {MICRO_ZIP}")
        print(f"extraction → {SRC / 'micro_extract'} depuis {MICRO_ZIP.name}")
        with zipfile.ZipFile(MICRO_ZIP) as zf:
            zf.extractall(SRC / "micro_extract")
    if not CHAR_SHEET.is_file():
        if not CHAR_ZIP.is_file():
            raise SystemExit(f"manquant: {CHAR_ZIP}")
        print(f"extraction → {SRC / 'chars_extract'} depuis {CHAR_ZIP.name}")
        with zipfile.ZipFile(CHAR_ZIP) as zf:
            zf.extractall(SRC / "chars_extract")
    if not CHAR_SHEET.is_file():
        raise SystemExit(f"manquant après extraction: {CHAR_SHEET}")
    if not MICRO.is_dir():
        raise SystemExit(f"manquant après extraction: {MICRO}")


def main() -> None:
    ensure_kenney_sources_extracted()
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
                    transform=f"compose · trim · NEAREST pieds {EXPORT_PX}px · {note}",
                    semantic="héros joueur",
                ),
            )
        )

    # Créatures — tuiles Kenney Micro Roguelike (CC0), index documenté (style 0x72 16×16)
    enemy_tiles: list[tuple[str, int, str, str]] = [
        ("enemy_thorn_guardian", 12, "crustacé / garde épineuse", "crustacé"),
        ("enemy_sprite_01", 26, "végétal — mousse", "végétal"),
        ("enemy_sprite_02", 11, "gobelin — éclaireur", "gobelin"),
        ("enemy_sprite_03", 22, "spectre — feu follet", "spectre"),
        ("enemy_sprite_04", 10, "squelette — garde d'écorce", "squelette"),
        ("enemy_sprite_05", 25, "imp — hurleur", "démon"),
        ("enemy_sprite_06", 21, "araignée — lieur de racines", "araignée"),
        ("enemy_sprite_07", 20, "rat — traqueur", "vermine"),
        ("enemy_sprite_08", 18, "serpent — gardien", "serpent"),
        ("enemy_sprite_09", 17, "chauve-souris — pipistrelle", "chauve-souris"),
        ("enemy_mist_wolf", 19, "loup quadrupède — brumes", "loup"),
        ("enemy_boss_sprite", 13, "boss — tyran occulaire (agrandi)", "boss"),
    ]
    micro_url = "https://kenney.nl/assets/micro-roguelike"
    for name, idx, note, family in enemy_tiles:
        im = load_micro_tile(idx)
        px = BOSS_PX if name == "enemy_boss_sprite" else EXPORT_PX
        specs.append(
            (
                name,
                im,
                px,
                Entry(
                    id=name,
                    author="Kenney",
                    source_url=micro_url,
                    license="CC0",
                    origin=f"micro_extract/Tiles/Colored/tile_{idx:04d}.png",
                    transform=f"tuile {idx:04d} · trim · NEAREST pieds {px}px · {note}",
                    semantic=family,
                ),
            )
        )

    terrain_building: list[tuple[str, int | None, int, str, str]] = [
        ("terrain_grass", None, TERRAIN_PX, "herbe", "terrain"),
        ("terrain_path", 99, TERRAIN_PX, "chemin", "terrain"),
        ("terrain_tree", 76, TERRAIN_PX, "arbre", "terrain"),
        ("building_camp", 103, TERRAIN_PX, "repaire / maison", "bastion"),
        ("building_wall", 0, TERRAIN_PX, "rempart", "rempart"),
        ("building_tower_restored", 104, TERRAIN_PX, "tour restaurée", "rempart"),
        ("building_tower_ruins", 126, TERRAIN_PX, "tour en ruine", "rempart"),
        ("building_gate", 128, TERRAIN_PX, "portail", "rempart"),
        ("forge_anvil", 27, EXPORT_PX, "enclume", "forge"),
        ("arena_floor", 98, TERRAIN_PX, "sol arène", "entraînement"),
        ("combat_backdrop", 72, TERRAIN_PX, "fond combat", "arène"),
        ("potion_icon", 95, EXPORT_PX, "potion", "accessoire"),
        ("trophy_icon", 94, EXPORT_PX, "trophée", "accessoire"),
        ("forge_flame_icon", 120, EXPORT_PX, "feu de forge", "accessoire"),
    ]
    for name, idx, px, note, family in terrain_building:
        im = pixel_grass_16() if idx is None else load_micro_tile(idx)
        specs.append(
            (
                name,
                im,
                px,
                Entry(
                    id=name,
                    author="Kenney" if idx is not None else "LifeQuest (dérivé)",
                    source_url=micro_url if idx is not None else "scripts/prepare_eloria_sprites.py",
                    license="CC0" if idx is not None else "projet",
                    origin="pixel_grass_16()" if idx is None else f"micro tile_{idx:04d}.png",
                    transform=f"{'herbe originale' if idx is None else f'tuile {idx:04d}'} · NEAREST {px}px · {note}",
                    semantic=family,
                ),
            )
        )

    source_checksums = {}
    for rel in ("kenney_microroguelike.zip", "kenney_roguelike_characters.zip"):
        p = SRC / rel
        if p.is_file():
            source_checksums[rel] = sha256_file(p)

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
                "fileSha256": sha256_file(out_path),
                **info,
            }
        )

    payload = {
        "version": "v1-10h-r1",
        "sourceChecksums": source_checksums,
        "sourceNotes": {
            "creatures_primary": "Kenney Micro Roguelike (CC0) — indices tuile explicites",
            "creatures_target": "0x72 Dungeon Tileset II — téléchargement itch non automatisé sur VM ; indices micro alignés 16×16",
            "architecture": "Kenney Micro Roguelike tuiles bâtiment",
            "heroes": "Kenney Roguelike Character pack (compose couches)",
        },
        "entries": manifest_entries,
    }
    MANIFEST.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"prepared {len(manifest_entries)} sprites → {OUT}")
    print(MANIFEST)


if __name__ == "__main__":
    main()