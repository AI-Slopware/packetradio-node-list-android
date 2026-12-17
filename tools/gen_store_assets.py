#!/usr/bin/env python3
"""Erzeugt Play-Store-Grafiken aus dem vorhandenen App-Icon und den Screenshots."""
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICON = ROOT / "prappicon.png"
SHOTS = ROOT / "docs" / "screenshots"
OUT = ROOT / "docs" / "store"
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "screenshots").mkdir(exist_ok=True)

# 512px App-Icon
icon = Image.open(ICON).convert("RGBA").resize((512, 512), Image.LANCZOS)
icon.save(OUT / "icon-512.png")

# Feature Graphic 1024x500
fg = Image.new("RGB", (1024, 500), "#0a0f14")
d = ImageDraw.Draw(fg)
for x in range(0, 1024, 64):
    d.line((x, 0, x, 500), fill="#101b23", width=1)
small = icon.resize((300, 300), Image.LANCZOS)
fg.paste(small, (70, 100), small)
try:
    f1 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 62)
    f2 = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
except OSError:
    f1 = f2 = ImageFont.load_default()
d.text((420, 155), "Packet Radio Nodes", font=f1, fill="#35d0c0")
d.text((422, 240), "Nodes · Digipeater · BBS", font=f2, fill="#ffb454")
d.text((422, 290), "Sorted by your location", font=f2, fill="#dce8ee")
d.text((422, 360), "OpenStreetMap · offline CSV", font=f2, fill="#8ba4b2")
fg.save(OUT / "feature-graphic.png")

# Screenshots kopieren (nummeriert fuer Play Console)
mapping = {
    "portrait-list.png": "01-phone-list.png",
    "portrait-map.png": "02-phone-map.png",
    "landscape-map.png": "03-tablet-list-map.png",
    "offline.png": "04-offline.png",
}
for src, dst in mapping.items():
    shutil.copy2(SHOTS / src, OUT / "screenshots" / dst)

print("OK:", OUT / "icon-512.png", OUT / "feature-graphic.png")
print("OK:", len(mapping), "screenshots")
