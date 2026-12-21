"""Six exploratory Quincestone symbol directions on a 1000-unit grid."""
import math
from geo import *

C = 500


def c1_sculpted():
    """Sculpted Q / Keel: one mass, round in three quadrants, a cornerstone keel in the fourth."""
    outer = U(circle(C, C, 400), rect(C, C, 400, 400))
    outer = round_corners(outer, 30)
    return [("main", D(outer, circle(C, C, 196)))]


def c2_quince_stone():
    """Quince Stone: a water-polished pebble whose weight settles to the lower right."""
    pts = []
    for i in range(180):
        t = 2 * math.pi * i / 180
        c, s = math.cos(t), math.sin(t)
        n = 2.5
        x = 410 * math.copysign(abs(c) ** (2 / n), c)
        y = 385 * math.copysign(abs(s) ** (2 / n), s)
        # gentle asymmetry: fuller toward lower right
        bias = 1 + 0.06 * max(0, (c + s) / math.sqrt(2))
        pts.append((C + x * bias, C + y * bias))
    pebble = smooth_closed(pts)
    spur = xf(rrect(-60, -70, 220, 140, 70), rot=45, tx=C + 330, ty=C + 330)
    outer = U(pebble, spur)
    counter = xf(circle(0, 0, 175), sx=1.08, sy=0.94, rot=-30, tx=C - 35, ty=C - 40)
    return [("main", D(outer, counter))]


def c3_intelligent():
    """Intelligent Q / Open Orbit: intent leaves the core through a deliberate opening."""
    ring = stroke(arc_centerline(C, C, 315, 72, 378), 124)
    a = math.radians(45)
    tail = stroke(line([(C + 95 * math.cos(a), C + 95 * math.sin(a)), (C + 480 * math.cos(a), C + 480 * math.sin(a))]), 124)
    return [("main", ring), ("accent", tail)]


def c4_connected():
    """Connected Form: two halves - customer and business - offset into one Q."""
    ring = D(circle(C, C, 400), circle(C, C, 200))
    ur = I(ring, halfplane(1, -1, 0))  # x - y >= 0 : upper-right half
    ll = D(ring, halfplane(1, -1, 0))
    s, g = 120 / math.sqrt(2), 20 / math.sqrt(2)
    ur = xf(ur, tx=s + g, ty=s - g)
    ll = xf(ll, tx=-g, ty=g)
    return [("main", ll), ("accent", ur)]


def c5_precision():
    """Precision Mark: a cut stone - octagonal facets around a perfect circular counter."""
    pts = [(C + 425 * math.cos(math.radians(22.5 + 45 * i)), C + 425 * math.sin(math.radians(22.5 + 45 * i))) for i in range(8)]
    octa = poly(pts)
    blade = xf(rect(-90, -74, 330, 148), rot=45, tx=C + 330, ty=C + 330)
    blade = D(blade, halfplane(1, 1, 2 * C + 560 * math.sqrt(2)))
    outer = U(octa, blade)
    return [("main", D(outer, circle(C, C, 198)))]


def c6_cornerstone(gap=34):
    """Signature / Cornerstone: a ring set into a cornerstone; the cut is the Q tail."""
    R, r = 400, 204
    ring = D(circle(C, C, R), circle(C, C, r))
    corner = rect(C, C, 400, 400)
    piece = D(corner, circle(C, C, R + gap))
    # trim the hair-thin tips so the cornerstone reads as a solid block
    piece = I(piece, halfplane(1, 1, 2 * C + 560))
    piece = round_corners(piece, 14)
    return [("main", ring), ("accent", piece)]


def c6b_cut_keel(gap=40):
    """Cornerstone variant: the keel separated by a single straight cut."""
    outer = round_corners(U(circle(C, C, 400), rect(C, C, 400, 400)), 30)
    body = D(outer, circle(C, C, 196))
    cut = 2 * C + 600
    main = D(body, halfplane(1, 1, cut - gap * math.sqrt(2) / 2))
    tip = I(outer, halfplane(1, 1, cut + gap * math.sqrt(2) / 2))
    return [("main", main), ("accent", tip)]


def c7_operating_q(gap=40, R=400, r=205):
    """Operating Q: Intent, Decision, Action, Outcome - four stones, the fourth squared as the cornerstone."""
    ring = D(circle(C, C, R), circle(C, C, r))
    outcome = D(rect(C, C, R, R), circle(C, C, r))
    shape = U(ring, outcome)
    h = gap / 2
    cross = U(rect(C - h, 0, gap, 1000), rect(0, C - h, 1000, gap))
    shape = D(shape, cross)
    shape = round_corners(shape, 10)
    out = I(shape, rect(C, C, 500, 500))
    rest = D(shape, rect(C, C, 500, 500))
    return [("main", rest), ("accent", out)]


def c6b_v(cut, gap):
    return lambda: c6b_cut_keel_p(cut, gap)


def c6b_cut_keel_p(cutd, gap):
    outer = round_corners(U(circle(C, C, 400), rect(C, C, 400, 400)), 30)
    body = D(outer, circle(C, C, 196))
    cut = 2 * C + cutd
    main = D(body, halfplane(1, 1, cut - gap * math.sqrt(2) / 2))
    tip = I(outer, halfplane(1, 1, cut + gap * math.sqrt(2) / 2))
    return [("main", main), ("accent", tip)]


CONCEPTS = {
    "c1-sculpted-q": ("Sculpted Q", "Keel", c1_sculpted),
    "c2-quince-stone": ("Quince Stone", "Polished pebble", c2_quince_stone),
    "c3-intelligent-q": ("Intelligent Q", "Open orbit", c3_intelligent),
    "c4-connected-form": ("Connected Form", "Two halves", c4_connected),
    "c5-precision-mark": ("Precision Mark", "Cut stone", c5_precision),
    "c6-cornerstone": ("Signature Symbol", "Cornerstone", c6_cornerstone),
    "c6b-cut-keel": ("Signature Symbol", "Cut keel", c6b_cut_keel),
    "c6b-540-36": ("Cut keel", "cut 540 gap 36", c6b_v(540, 36)),
    "c6b-500-40": ("Cut keel", "cut 500 gap 40", c6b_v(500, 40)),
    "c7-operating-q": ("Operating Q", "Four stages", c7_operating_q),
}


def svg(parts, fg="#146B5A", accent=None, bg=None, size=1000, pad=0):
    accent = accent or fg
    vb = f"{-pad} {-pad} {1000 + 2 * pad} {1000 + 2 * pad}"
    body = "".join(f'<path fill="{accent if role == "accent" else fg}" d="{to_d(p)}"/>' for role, p in parts)
    bgr = f'<rect x="{-pad}" y="{-pad}" width="{1000 + 2 * pad}" height="{1000 + 2 * pad}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{size}" height="{size}">{bgr}{body}</svg>'


if __name__ == "__main__":
    import os, json
    os.makedirs("out/concepts", exist_ok=True)
    for key, (name, sub, fn) in CONCEPTS.items():
        parts = fn()
        open(f"out/concepts/{key}.svg", "w").write(svg(parts, pad=60))
    print("ok")
