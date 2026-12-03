#!/usr/bin/env python3
"""V1-10H-R2 — planches compositions bâtiments (12) et décors région (10)."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PREP = ROOT / "assets" / "kingdom" / "prepared"
ART = ROOT / "assets" / "art-direction"

CELL_W, CELL_H = 160, 96
PAD = 12
BG = (18, 24, 22, 255)
LABEL = (150, 180, 165)
TITLE = (212, 168, 67)

BUILDINGS = ("bastion", "forge", "remparts", "training")
REGIONS = (
    "forest",
    "dunes",
    "jade",
    "wind",
    "azur",
    "ember",
    "frost",
    "obsidian",
    "echo",
    "citadel",
)

REGION_TINT = {
    "forest": (26, 53, 40),
    "dunes": (74, 58, 34),
    "jade": (30, 64, 53),
    "wind": (42, 58, 74),
    "azur": (34, 56, 88),
    "ember": (74, 42, 30),
    "frost": (46, 74, 90),
    "obsidian": (30, 30, 40),
    "echo": (58, 46, 74),
    "citadel": (58, 50, 40),
}


def compose_building(building: str, level: int) -> Image.Image:
    im = Image.new("RGBA", (CELL_W, CELL_H), (13, 26, 24, 255))
    draw = ImageDraw.Draw(im)
    ground = int(CELL_H * 0.78)
    draw.rectangle((0, ground, CELL_W, CELL_H), fill=(12, 20, 18))
    cx = CELL_W // 2
    if building == "bastion":
        tower = PREP / ("building_tower_restored.png" if level >= 1 else "building_tower_ruins.png")
        if tower.is_file() and level >= 1:
            t = Image.open(tower).convert("RGBA").resize((56, 56), Image.Resampling.NEAREST)
            im.paste(t, (cx - 28, ground - 58), t)
        draw.polygon([(cx - 40, ground), (cx, ground - 36), (cx + 40, ground)], outline=TITLE, fill=(60, 80, 74, 180))
    elif building == "forge":
        if level >= 1 and (PREP / "forge_anvil.png").is_file():
            t = Image.open(PREP / "forge_anvil.png").convert("RGBA").resize((48, 48), Image.Resampling.NEAREST)
            im.paste(t, (cx - 24, ground - 42), t)
        draw.rectangle((cx - 34, ground - 28, cx + 34, ground), fill=(70, 85, 80))
        if level >= 2:
            draw.ellipse((cx - 10, ground - 36, cx + 10, ground - 20), fill=(220, 120, 50, 180))
    elif building == "remparts":
        h = 18 + level * 10
        for off in (-50, -16, 18, 52):
            draw.rectangle((cx + off - 18, ground - h, cx + off + 18, ground), fill=(80, 95, 90, 220))
    else:
        draw.ellipse((cx - 44, ground - 8, cx + 44, ground + 8), fill=(70, 85, 80))
        if level >= 1:
            draw.ellipse((cx + 20, ground - 42, cx + 36, ground - 26), outline=TITLE)
        if level >= 2:
            draw.rectangle((cx - 36, ground - 22, cx - 10, ground - 12), fill=(90, 105, 100))
    return im


def compose_region(region: str) -> Image.Image:
    tint = REGION_TINT.get(region, (30, 45, 40))
    im = Image.new("RGBA", (CELL_W, CELL_H), (*tint, 255))
    draw = ImageDraw.Draw(im)
    ground = int(CELL_H * 0.62)
    draw.rectangle((0, ground, CELL_W, CELL_H), fill=(10, 16, 14, 230))
    if region == "forest" and (PREP / "terrain_tree.png").is_file():
        t = Image.open(PREP / "terrain_tree.png").convert("RGBA").resize((40, 40), Image.Resampling.NEAREST)
        for x in (20, 70, 110):
            im.paste(t, (x, ground - 50), t)
    elif region == "dunes":
        draw.pieslice((10, ground - 40, 90, ground + 20), 200, 340, fill=(120, 95, 55, 160))
    elif region == "citadel":
        draw.rectangle((CELL_W * 0.2, ground - 70, CELL_W * 0.8, ground - 52), fill=(70, 85, 80))
        draw.polygon([(CELL_W * 0.25, ground - 70), (CELL_W * 0.3, ground - 84), (CELL_W * 0.35, ground - 70)], fill=TITLE)
    elif region == "ember":
        for x in (40, 90, 120):
            draw.ellipse((x - 6, ground - 10, x + 6, ground + 2), fill=(220, 90, 40, 200))
    else:
        draw.line((0, ground, CELL_W, ground + 4), fill=(180, 200, 190), width=2)
    return im


def sheet(title: str, cells: list[tuple[str, Image.Image]], out_name: str, *, cols: int) -> Path:
    rows = max(1, (len(cells) + cols - 1) // cols)
    w = cols * (CELL_W + PAD) + PAD
    h = PAD + 32 + rows * (CELL_H + PAD + 14) + PAD
    canvas = Image.new("RGBA", (w, h), BG)
    draw = ImageDraw.Draw(canvas)
    draw.text((PAD, PAD), title, fill=TITLE)
    y0 = PAD + 26
    for i, (label, thumb) in enumerate(cells):
        col, row = i % cols, i // cols
        x = PAD + col * (CELL_W + PAD)
        y = y0 + row * (CELL_H + PAD + 14)
        canvas.paste(thumb, (x, y), thumb)
        draw.text((x, y + CELL_H + 2), label[:24], fill=LABEL)
    out = ART / out_name
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out, optimize=True)
    return out


def main() -> None:
    building_cells: list[tuple[str, Image.Image]] = []
    for b in BUILDINGS:
        for lv in range(3):
            building_cells.append((f"{b} niv.{lv}", compose_building(b, lv)))
    sheet("V1-10H-R2 bâtiments (4×3 niveaux)", building_cells, "v1-10h-r2-buildings.png", cols=4)

    region_cells = [(r, compose_region(r)) for r in REGIONS]
    sheet("V1-10H-R2 décors région", region_cells, "v1-10h-r2-regions.png", cols=5)
    print("Planches R2:", ART / "v1-10h-r2-buildings.png", ART / "v1-10h-r2-regions.png")


if __name__ == "__main__":
    main()