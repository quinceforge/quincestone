"""Cornerstone Q, refined: the Set Stone symbol (QVS 4 refinement proposal).

Construction on the same 1000-unit artboard and module as the #171 master (u = 20):
  Ring:    outer circle R = 20u, counter r = 10.5u, concentric at (500, 500).
  Stone:   a 12u square, axis-aligned, centred on the 45-degree axis (20 - 6 * sqrt 2)u,
           about 11.51u, from the centre, so it is inlaid across the lower-right of the
           ring: its outer corner lands exactly on the outer circle and its inner corner
           enters the counter.
  Joints:  2u mortar joints around the stone, horizontal and vertical only.

Why this replaces the diagonal cut of #171:
  * The outline stays a circle. Nothing projects into the lower-right corner of the
    bounding square, which is where the speech-bubble and map-pin readings came from.
  * The Q is made by a stone set into the ring, not by a tail, so it does not follow
    the ring-plus-diagonal-tail pattern shared by most geometric Q marks.
  * Joints are axis-aligned, so on screens they fall on whole pixels. The dedicated
    16 px drawing places them exactly on the pixel grid.

Drawings:
  master   32 px and above, print
  micro    20 to 31 px: 3u joints
  px16     below 20 px (and the 32, 48 px favicon entries): authored on a 16 x 16 grid,
           ring 4 px, stone 5 px, joints 1 px on whole pixels. To stay a whole-pixel
           square the stone's corner reaches about 1.2 px past the curve.

Run from this directory: python3 refined.py  (writes ../assets and ../build/jobs.json)
Then rasterise with the #171 renderer: node ../../source/render.mjs --batch ../build/jobs.json
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "source"))

from geo import *          # noqa: E402,F401  (skia-pathops helpers from #171)
import mark                # noqa: E402
from letters import compose, RC, W, H  # noqa: E402
import letters  # noqa: E402

# The inlaid stone extends the Q slightly to the right, so the Q-u pair loses the #171 overlap.
letters.KERN[("Q", "u")] = 0

u, C = 20, 500
R, r = 20 * u, 10.5 * u
SIDE = 12 * u
GAP = 2 * u
MICRO_GAP = 3 * u
STONE_D = (20 - 6 * math.sqrt(2)) * u   # about 11.51u: the stone's outer corner lands exactly on the outer circle
PAL = {
    "forest": "#146B5A", "charcoal": "#18221E", "chalk": "#F5F2E9", "white": "#FFFFFF",
    "mineral": "#DFE8E1", "deep-forest": "#10231D", "quince": "#D9AA47", "mint": "#83CBB2", "black": "#000000",
}
ASSETS = os.path.join(HERE, "..", "assets")
BUILD = os.path.join(HERE, "..", "build")
VB = (100, 100, 800, 800)   # the silhouette's exact square
jobs = []


def set_stone(gap=GAP, side=SIDE, ring_r=r, dist=STONE_D):
    ring = D(circle(C, C, R), circle(C, C, ring_r))
    c = C + dist / math.sqrt(2)
    stone = rect(c - side / 2, c - side / 2, side, side)
    joints = rect(c - side / 2 - gap, c - side / 2 - gap, side + 2 * gap, side + 2 * gap)
    return D(ring, joints), stone


def px16():
    """16 x 16 grid drawing scaled to the 1000 artboard: 1 px = 62.5 units."""
    k = 1000 / 16
    ring = D(circle(8 * k, 8 * k, 7.25 * k), circle(8 * k, 8 * k, 3.25 * k))
    joints = rect(8 * k, 8 * k, 7 * k, 7 * k)
    stone = rect(9 * k, 9 * k, 5 * k, 5 * k)
    return D(ring, joints), stone


MASTER = set_stone()
MICRO = set_stone(gap=MICRO_GAP)
PX16 = px16()


def w(rel, text):
    full = os.path.join(ASSETS, rel)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w").write(text)


def png(svg_rel, png_rel, size):
    jobs.append({"in": os.path.join(ASSETS, svg_rel), "out": os.path.join(ASSETS, png_rel), "size": size})


def symbol_svg(parts, fg, stone=None, bg=None, vb=VB, label="Quincestone symbol", size=None):
    ring, st = parts
    x, y, ww, hh = vb
    dims = f' width="{size}" height="{size}"' if size else ""
    out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {ww:g} {hh:g}"{dims} role="img"><title>{label}</title>'
    if bg:
        out += f'<rect x="{x:g}" y="{y:g}" width="{ww:g}" height="{hh:g}" fill="{bg}"/>'
    if stone and stone != fg:
        out += f'<path fill="{fg}" d="{to_d(ring)}"/><path fill="{stone}" d="{to_d(st)}"/>'
    else:
        out += f'<path fill="{fg}" d="{to_d(U(ring, st))}"/>'
    return out + "</svg>"


# Symbol colourways. Quince is allowed only on Charcoal or Deep Forest (contrast rule from QVS 4):
# the retired Forest + Quince treatment measured 2.98:1 and is not reproduced here.
SYMBOLS = {
    "forest": ("forest", None, None),
    "charcoal": ("charcoal", None, None),
    "chalk": ("chalk", None, None),
    "black": ("black", None, None),
    "white": ("white", None, None),
    "chalk-quince-on-charcoal": ("chalk", "quince", "charcoal"),
    "chalk-quince-on-deep-forest": ("chalk", "quince", "deep-forest"),
}


def build_symbols():
    for name, (fg, st, bg) in SYMBOLS.items():
        for drawing, parts in (("", MASTER), ("micro-", MICRO)):
            rel = f"symbol/quincestone-symbol-{drawing}{name}.svg"
            w(rel, symbol_svg(parts, PAL[fg], PAL[st] if st else None, PAL[bg] if bg else None))
    w("symbol/quincestone-symbol-16px-forest.svg", symbol_svg(PX16, PAL["forest"], vb=(0, 0, 1000, 1000), label="Quincestone symbol (16 px drawing)"))


def build_favicons():
    """favicon.svg uses the 16 px grid drawing, so it is pixel-exact at 16, 32 and 48."""
    d = to_d(U(*PX16))
    w("favicon/favicon.svg",
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><title>Quincestone</title>'
      f'<style>path{{fill:{PAL["forest"]}}}@media (prefers-color-scheme:dark){{path{{fill:{PAL["mint"]}}}}}</style>'
      f'<path d="{d}"/></svg>')
    w("favicon/favicon-16-forest.svg", symbol_svg(PX16, PAL["forest"], vb=(0, 0, 1000, 1000), label="Quincestone"))
    w("favicon/favicon-micro-forest.svg", symbol_svg(MICRO, PAL["forest"], vb=(60, 60, 880, 880), label="Quincestone"))
    w("favicon/favicon-master-forest.svg", symbol_svg(MASTER, PAL["forest"], vb=(60, 60, 880, 880), label="Quincestone"))
    for s in (16, 32, 48):
        png("favicon/favicon-16-forest.svg", f"favicon/favicon-{s}.png", s)
    png("favicon/favicon-micro-forest.svg", "favicon/favicon-24.png", 24)
    png("favicon/favicon-master-forest.svg", "favicon/favicon-64.png", 64)
    # Apple touch icon: Forest field, Chalk symbol, master drawing.
    w("favicon/apple-touch-icon.svg", icon_svg(PAL["forest"], PAL["chalk"]))
    png("favicon/apple-touch-icon.svg", "favicon/apple-touch-icon.png", 180)


def icon_svg(bg, fg, stone=None, frac=0.56, parts=MASTER):
    s = 1024 * frac / 800
    off = (1024 - 800 * s) / 2
    ring, st = parts
    g = f'<g transform="translate({off:.2f} {off:.2f}) scale({s:.5f}) translate(-100 -100)">'
    if stone:
        g += f'<path fill="{fg}" d="{to_d(ring)}"/><path fill="{stone}" d="{to_d(st)}"/>'
    else:
        g += f'<path fill="{fg}" d="{to_d(U(ring, st))}"/>'
    g += "</g>"
    bgr = f'<rect width="1024" height="1024" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img"><title>Quincestone</title>{bgr}{g}</svg>'


APP_ICONS = {
    "forest": ("forest", "chalk", None),
    "chalk": ("chalk", "forest", None),
    "charcoal": ("charcoal", "chalk", "quince"),
    "deep-forest": ("deep-forest", "chalk", "quince"),
}


def build_app_icons():
    for name, (bg, fg, st) in APP_ICONS.items():
        rel = f"app-icon/quincestone-app-icon-{name}-1024.svg"
        w(rel, icon_svg(PAL[bg], PAL[fg], PAL[st] if st else None))
        png(rel, f"app-icon/quincestone-app-icon-{name}-1024.png", 1024)


def g_Q_set():
    """Monoline capital Q that repeats the Set Stone: a square stone inlaid across the stroke."""
    rad = RC + W / 2
    cx, cy = rad, H / 2
    ring = D(circle(cx, cy, rad), circle(cx, cy, rad - W))
    side, gap = 1.9 * W, 26
    dist = RC + 0.35 * W
    # y-up glyph space: lower right is +x, -y
    sx, sy = cx + dist / math.sqrt(2), cy - dist / math.sqrt(2)
    stone = rect(sx - side / 2, sy - side / 2, side, side)
    joints = rect(sx - side / 2 - gap, sy - side / 2 - gap, side + 2 * gap, side + 2 * gap)
    return U(D(ring, joints), stone), 2 * rad


def build_wordmark_and_lockup():
    wm, wm_w, wm_h = compose("Quincestone", glyph_overrides={"Q": g_Q_set})
    for name in ("charcoal", "forest", "chalk"):
        w(f"wordmark/quincestone-wordmark-set-{name}.svg",
          f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {wm_w:.0f} {wm_h:.0f}" role="img"><title>Quincestone</title>'
          f'<path fill="{PAL[name]}" d="{to_d(wm)}"/></svg>')
    # Horizontal lockup: symbol height = 1.3 x cap height; gap = 10u (the #171 rule).
    sym_h, cap = 800.0, 700.0
    k = sym_h / (1.3 * cap)
    gap = 10 * u
    wm_x = sym_h + gap
    wm_y = sym_h / 2 + 8 - (12 + cap / 2) * k
    width = wm_x + wm_w * k
    for theme, (fg, sym) in {"light": ("charcoal", "forest"), "dark": ("chalk", "chalk")}.items():
        w(f"lockup/quincestone-lockup-set-horizontal-{theme}.svg",
          f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {sym_h:.0f}" role="img"><title>Quincestone</title>'
          f'<path fill="{PAL[sym]}" d="{to_d(U(*MASTER))}" transform="translate(-100 -100)"/>'
          f'<path fill="{PAL[fg]}" d="{to_d(wm)}" transform="translate({wm_x:.2f} {wm_y:.2f}) scale({k:.5f})"/></svg>')
        png(f"lockup/quincestone-lockup-set-horizontal-{theme}.svg", f"lockup/quincestone-lockup-set-horizontal-{theme}-1200.png", 1200)


def build_paths_module():
    """Geometry for the design-system logo component (engineering/packages/ui/src/brand)."""
    data = {
        "viewBox": "100 100 800 800",
        "master": {"ring": to_d(MASTER[0]), "stone": to_d(MASTER[1])},
        "micro": {"ring": to_d(MICRO[0]), "stone": to_d(MICRO[1])},
        "px16": {"viewBox": "0 0 1000 1000", "ring": to_d(PX16[0]), "stone": to_d(PX16[1])},
        "microBelowPx": 32, "px16BelowPx": 20,
    }
    os.makedirs(BUILD, exist_ok=True)
    json.dump(data, open(os.path.join(BUILD, "set-stone.json"), "w"), indent=1)


if __name__ == "__main__":
    build_symbols()
    build_favicons()
    build_app_icons()
    build_wordmark_and_lockup()
    build_paths_module()
    os.makedirs(BUILD, exist_ok=True)
    json.dump(jobs, open(os.path.join(BUILD, "jobs.json"), "w"), indent=1)
    print("svg written; raster jobs:", len(jobs))
