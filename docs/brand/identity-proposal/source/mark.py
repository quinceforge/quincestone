"""Quincestone master symbol: the Cornerstone Q.

Construction on a 1000-unit artboard, module u = 20.
  Ring:        outer circle R = 20u, counter r = 10u, concentric at (500, 500)
  Cornerstone: the lower-right quadrant is squared to the circle's bounding box
  Keel corner: radius 1.5u
  The cut:     perpendicular to the 45-degree axis, 2u wide; the separated
               cornerstone has 12u legs.
The full silhouette fits an exact 40u x 40u square (100..900).
"""
import math
from geo import *

u = 20
C = 500
R, r = 20 * u, 10 * u
KEEL_R = 1.5 * u
GAP = 2 * u
TIP_LEG = 12 * u


def outer():
    return round_corners(U(circle(C, C, R), rect(C, C, R, R)), KEEL_R)


def cornerstone(gap=GAP, tip_leg=TIP_LEG):
    """Returns (ring_body, cornerstone_tip)."""
    o = outer()
    body = D(o, circle(C, C, r))
    s_tip = 2 * (C + R) - tip_leg          # x + y at the tip's cut face
    s_body = s_tip - gap * math.sqrt(2)
    main = D(body, halfplane(1, 1, s_body))
    tip = I(o, halfplane(1, 1, s_tip))
    return main, tip


def micro():
    """16 to 31 px: the cut is widened so it survives pixel snapping."""
    return cornerstone(gap=3.5 * u, tip_leg=13 * u)


def solid():
    """Single-path silhouette (no cut) for embossing and debossing only."""
    return D(outer(), circle(C, C, r)), None


def orbit():
    """Shortlist B, refined: Open Orbit."""
    ring = stroke(arc_centerline(C, C, 318, 68, 382), 140)
    a = math.radians(45)
    tail = stroke(line([(C + 70 * math.cos(a), C + 70 * math.sin(a)), (C + 478 * math.cos(a), C + 478 * math.sin(a))]), 140)
    return ring, tail


def operating(gap=30):
    """Shortlist C, refined: Operating Q (Intent, Decision, Action, Outcome)."""
    ring = D(circle(C, C, R), circle(C, C, r))
    out = D(rect(C, C, R, R), circle(C, C, r))
    shape = U(ring, out)
    h = gap / 2
    shape = D(shape, U(rect(C - h, 0, gap, 1000), rect(0, C - h, 1000, gap)))
    shape = round_corners(round_corners(shape, 12), 0)
    o = I(shape, rect(C, C, 500, 500))
    return D(shape, rect(C, C, 500, 500)), o


def parts_svg(main, tip, fg, accent=None, bg=None, vb=(0, 0, 1000, 1000), size=None, extra=""):
    accent = accent or fg
    x, y, w, h = vb
    attrs = f' width="{size}" height="{size * h / w:.0f}"' if size else ""
    out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}"{attrs}>'
    if bg:
        out += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>'
    if tip is None or accent == fg:
        p = main if tip is None else U(main, tip)
        out += f'<path fill="{fg}" d="{to_d(p)}"/>'
    else:
        out += f'<path fill="{fg}" d="{to_d(main)}"/><path fill="{accent}" d="{to_d(tip)}"/>'
    return out + extra + "</svg>"
