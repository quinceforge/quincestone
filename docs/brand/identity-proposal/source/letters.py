"""Custom monoline Quincestone lettering.

Every glyph is drawn as a centerline, stroked to a fixed weight and outlined
with skia-pathops, so the wordmark is original geometry, not typed text.
Glyphs are authored y-up (baseline 0) and flipped when composed.
"""
import math
from geo import *

W = 84      # stroke weight
X = 500     # x-height
H = 700     # cap height
OV = 10     # overshoot for round forms


def st(p, cap="butt", join="miter"):
    return stroke(p, W, cap, join)


def bez(pts):
    """pts: start, then triples of (c1, c2, end)."""
    p = Path()
    p.moveTo(*pts[0])
    rest = pts[1:]
    for i in range(0, len(rest), 3):
        p.cubicTo(*rest[i], *rest[i + 1], *rest[i + 2])
    return p


# ---------- lowercase ----------
RO = (X + 2 * OV - W) / 2          # bowl centerline radius (218)


def g_o():
    r = RO
    return st(circle(r + W / 2, X / 2, r)), 2 * r + W


def g_c():
    r = RO
    cx = r + W / 2
    return st(arc_centerline(cx, X / 2, r, 42, 318)), 2 * r + W - 22


def g_e(variant="flat"):
    r = RO
    cx, cy = r + W / 2, X / 2
    bowl = st(arc_centerline(cx, cy, r, 0, 322))
    bar = rect(cx - r, cy - W / 2, 2 * r + W / 2, W)
    return U(bowl, bar), 2 * r + W


def g_n():
    ra = 178
    yc = X + OV - W / 2 - ra
    x0 = W / 2
    stem = st(line([(x0, 0), (x0, X)]))
    arch = st(arc_centerline(x0 + ra, yc, ra, 180, 0))
    leg = st(line([(x0 + 2 * ra, yc), (x0 + 2 * ra, 0)]))
    return U(stem, arch, leg), 2 * ra + W


def g_u():
    p, w = g_n()
    return xf(p, rot=180, ox=w / 2, oy=X / 2), w


def g_i(dot="round"):
    x0 = W / 2
    stem = st(line([(x0, 0), (x0, X)]))
    d = W * 1.18
    cy = X + 78 + d / 2
    tittle = circle(x0, cy, d / 2)
    return U(stem, tittle), W


def g_t():
    x0 = 92
    top = 628
    stem = st(line([(x0, 0), (x0, top)]))
    # custom: a single angled terminal echoing the symbol's 45-degree cut
    stem = D(stem, halfplane(-1, 1, top - x0 - W / 2 + 1 - 40))
    bar = rect(0, X - W, x0 + W / 2 + 128, W)
    return U(stem, bar), x0 + W / 2 + 128


def g_s(h=X, w=342, ov=OV):
    t = h + ov - W / 2
    b = -ov + W / 2
    m = (t + b) / 2 + 6
    L, R = W / 2, w - W / 2
    c = (L + R) / 2
    p = bez([
        (R - 6, t - 88),
        (R - 24, t - 20), (c + 52, t), (c, t),
        (c - 72, t), (L, t - 32), (L, (t + m) / 2 + 12),
        (L, m + 40), (c - 70, m + 14), (c, m),
        (c + 74, m - 14), (R, m - 38), (R, (b + m) / 2 - 10),
        (R, b + 38), (c + 72, b), (c, b),
        (c - 58, b), (L + 22, b + 18), (L + 4, b + 92),
    ])
    return st(p), w


# ---------- capitals ----------
RC = (H + 2 * OV - W) / 2   # cap bowl centerline radius (318)


def g_O():
    return st(circle(RC + W / 2, H / 2, RC)), 2 * RC + W


def g_Q(style="cornerstone"):
    r = RC
    cx, cy = r + W / 2, H / 2
    if style == "classic":
        bowl = st(circle(cx, cy, r))
        a = math.radians(-45)
        p0 = (cx + 0.42 * r * math.cos(a), cy + 0.42 * r * math.sin(a))
        p1 = (cx + 1.22 * r * math.cos(a), cy + 1.22 * r * math.sin(a))
        tail = st(line([p0, p1]))
        knock = st(line([p0, p1])) if False else stroke(line([p0, p1]), W + 44)
        return U(D(bowl, knock), tail), 2 * r + W
    # cornerstone Q: the symbol's construction in monoline
    R = r + W / 2
    outer = round_corners(U(circle(cx, cy, R), rect(cx, cy - R, R, R)), 10)
    ring = D(outer, circle(cx, cy, R - W))
    cutd = 0.93 * R
    gap = 28
    n = (1, -1)  # toward lower right in y-up
    s0 = cx - cy + cutd * math.sqrt(2)
    body = D(ring, halfplane(1, -1, s0 - gap / 2 * math.sqrt(2) / 1))
    tip = I(outer, halfplane(1, -1, s0 + gap / 2 * math.sqrt(2) / 1))
    tip = D(tip, circle(cx, cy, R - W))
    return U(body, tip), 2 * R


def g_C():
    return st(arc_centerline(RC + W / 2, H / 2, RC, 45, 315)), 2 * RC + W - 40


def g_U():
    ru = 262
    x0 = W / 2
    yb = ru + W / 2 - OV
    p = Path()
    p.moveTo(x0, H)
    p.lineTo(x0, yb)
    arc_centerline(x0 + ru, yb, ru, 180, 360, p, move=False)
    p.lineTo(x0 + 2 * ru, H)
    return st(p), 2 * ru + W


def g_I():
    return st(line([(W / 2, 0), (W / 2, H)])), W


def g_N():
    w = 520
    p = line([(W / 2, 0), (W / 2, H), (w - W / 2, 0), (w - W / 2, H)])
    return I(st(p), rect(-50, 0, w + 100, H)), w


def g_E():
    w = 400
    return U(rect(0, 0, W, H), rect(0, H - W, w, W), rect(0, H / 2 - W / 2 + 8, w - 40, W), rect(0, 0, w, W)), w


def g_T():
    w = 500
    return U(rect(0, H - W, w, W), rect(w / 2 - W / 2, 0, W, H)), w


def g_S():
    return g_s(H, 440, OV)


GLYPHS = {
    "o": g_o, "c": g_c, "e": g_e, "n": g_n, "u": g_u, "i": g_i, "t": g_t, "s": g_s,
    "O": g_O, "Q": g_Q, "C": g_C, "U": g_U, "I": g_I, "N": g_N, "E": g_E, "T": g_T, "S": g_S,
}

# side bearings (left, right) by glyph shape class, in units
SB = {
    "o": (34, 34), "c": (34, 10), "e": (34, 24), "n": (58, 56), "u": (56, 58), "i": (58, 58),
    "t": (12, 14), "s": (28, 28),
    "O": (40, 40), "Q": (40, 34), "C": (40, 16), "U": (62, 62), "I": (66, 66), "N": (66, 66),
    "E": (66, 30), "T": (14, 14), "S": (30, 30),
}
# pair kerning, units
KERN = {("t", "o"): -18, ("s", "t"): -6, ("c", "e"): 0, ("Q", "u"): -26, ("T", "O"): -24, ("S", "T"): -10,
        ("E", "S"): -6, ("C", "E"): 0, ("Q", "U"): -10}


def compose(text, tracking=0, glyph_overrides=None):
    glyph_overrides = glyph_overrides or {}
    x = 0
    out = Path()
    prev = None
    for ch in text:
        fn = glyph_overrides.get(ch, GLYPHS[ch])
        p, w = fn()
        l, r = SB[ch]
        if prev:
            x += KERN.get((prev, ch), 0) + tracking
        x += l
        out = U(out, xf(p, tx=x))
        x += w + r
        prev = ch
    # flip to y-down with the cap/ascender top at 0
    top = H + OV + 2
    return xf(out, sy=-1, ty=top), x, top + OV + 2
