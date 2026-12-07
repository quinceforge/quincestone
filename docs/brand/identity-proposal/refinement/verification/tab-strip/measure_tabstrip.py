"""Measures the favicon in the real tab-strip captures in this directory.

python3 measure_tabstrip.py   # writes tabstrip-measurements.json

For each capture: the tab background (most common colour in the icon column), the most common ink
colour, WCAG contrast between them, the share of inked pixels that are grey edge pixels (coverage 0.15
to 0.85) and the number of 4-connected parts at 50 percent coverage. Same definitions as optical.md.
"""
import json
from collections import Counter
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
# file, x range of the first tab's favicon column (device pixels)
CAPTURES = [
    ("chromium-149-light-dpr1.png", 45, 75),
    ("chromium-149-dark-dpr1.png", 45, 75),
    ("before-chromium-149-dark-dpr1-ico-declares-16x16.png", 45, 75),
    ("chromium-149-light-dpr2.png", 90, 150),
    ("chromium-149-dark-dpr2.png", 90, 150),
    ("firefox-161-light-dpr1.png", 8, 28),
    ("firefox-161-dark-dpr1.png", 8, 28),
]


def luminance(rgb):
    c = [v / 255 for v in rgb]
    c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def analyse(name, x0, x1):
    im = Image.open(HERE / name).convert("RGB")
    region = [(x, y) for x in range(x0, x1) for y in range(im.height)]
    bg = Counter(im.getpixel(p) for p in region).most_common(1)[0][0]
    dist = lambda c: sum(abs(a - b) for a, b in zip(c, bg))
    green = [p for p in region if dist(im.getpixel(p)) > 60 and im.getpixel(p)[1] - im.getpixel(p)[0] > 25]
    xs, ys = [p[0] for p in green], [p[1] for p in green]
    box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
    ink = Counter(im.getpixel(p) for p in green).most_common(1)[0][0]
    full = dist(ink)
    cov = {(x, y): min(1, dist(im.getpixel((x, y))) / full) for x in range(box[0], box[2]) for y in range(box[1], box[3])}
    inked = [p for p, v in cov.items() if v > 0.15]
    grey = [p for p in inked if cov[p] < 0.85]
    solid = {p for p, v in cov.items() if v >= 0.5}
    seen, parts = set(), 0
    for start in solid:
        if start in seen:
            continue
        parts += 1
        stack = [start]
        while stack:
            q = stack.pop()
            if q in seen or q not in solid:
                continue
            seen.add(q)
            x, y = q
            stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    lo, hi = sorted([luminance(ink), luminance(bg)])
    hexc = lambda c: "#%02X%02X%02X" % c
    return {
        "file": name,
        "icon_box_px": [box[2] - box[0], box[3] - box[1]],
        "tab_background": hexc(bg),
        "ink": hexc(ink),
        "contrast": round((hi + 0.05) / (lo + 0.05), 2),
        "grey_edge_share": round(len(grey) / len(inked), 2),
        "parts_at_50_percent": parts,
    }


if __name__ == "__main__":
    results = [analyse(*c) for c in CAPTURES]
    (HERE / "tabstrip-measurements.json").write_text(json.dumps(results, indent=2) + "\n")
    for r in results:
        print(r)
