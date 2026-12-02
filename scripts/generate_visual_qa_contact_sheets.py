#!/usr/bin/env python3
"""Contact sheets V1-10E — daily, kingdom, hero, combat, stats."""
from __future__ import annotations

from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    raise SystemExit(0)

ROOT = Path(__file__).resolve().parents[1]
CAP = ROOT / "qa" / "visual" / "captures"
OUT = ROOT / "qa" / "visual" / "contact-sheets"
OUT.mkdir(parents=True, exist_ok=True)

GROUPS = {
    "daily": ["A01", "A07", "A08", "A09", "R04", "R05", "R06"],
    "kingdom": ["A11", "A12", "R01", "R10"],
    "hero": ["A02", "A03", "A10", "R07", "R08", "R09"],
    "combat": ["A05", "A06", "R11"],
    "stats": ["R02"],
}


def thumbs_for(prefixes: list[str]) -> list[tuple[Path, str]]:
    rows = []
    for p in CAP.glob("*.png"):
        cap_id = p.name.split("-", 1)[0]
        if cap_id in prefixes and "classic-360" in p.name:
            rows.append((p, p.name))
    rows.sort(key=lambda x: x[1])
    return rows


def sheet(name: str, items: list[tuple[Path, str]]) -> None:
    if not items:
        return
    thumb_w, thumb_h = 360, 200
    pad = 8
    cols = min(4, len(items))
    rows_n = (len(items) + cols - 1) // cols
    w = cols * (thumb_w + pad) + pad
    h = rows_n * (thumb_h + pad + 20) + pad + 24
    canvas = Image.new("RGB", (w, h), (16, 20, 18))
    draw = ImageDraw.Draw(canvas)
    draw.text((pad, 4), f"V1-10E — {name}", fill=(212, 168, 67))
    for i, (src, label) in enumerate(items):
        col, row = i % cols, i // cols
        x = pad + col * (thumb_w + pad)
        y = 24 + row * (thumb_h + pad + 20)
        img = Image.open(src).convert("RGB")
        img.thumbnail((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        canvas.paste(img, (x, y))
        draw.text((x, y + thumb_h + 2), label[:40], fill=(180, 190, 185))
    out = OUT / f"contact-{name}.png"
    canvas.save(out)
    print("wrote", out)


def main() -> None:
    for name, ids in GROUPS.items():
        sheet(name, thumbs_for(ids))


if __name__ == "__main__":
    main()