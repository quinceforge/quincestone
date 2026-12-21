"""Tiny vector geometry kit for the Quincestone identity exploration.

All shapes are skia-pathops Paths in SVG (y-down) coordinates. Booleans are
resolved to clean outlines so exported SVGs contain only filled paths.
"""
import math
import pathops
from pathops import Path, PathOp, LineCap, LineJoin

K = 0.5522847498  # cubic circle constant


def circle(cx, cy, r, ccw=False):
    p = Path()
    k = K * r
    pts = [(cx + r, cy), (cx, cy + r), (cx - r, cy), (cx, cy - r)]
    p.moveTo(*pts[0])
    p.cubicTo(cx + r, cy + k, cx + k, cy + r, *pts[1])
    p.cubicTo(cx - k, cy + r, cx - r, cy + k, *pts[2])
    p.cubicTo(cx - r, cy - k, cx - k, cy - r, *pts[3])
    p.cubicTo(cx + k, cy - r, cx + r, cy - k, *pts[0])
    p.close()
    if ccw:
        p.reverse()
    return p


def poly(points):
    p = Path()
    p.moveTo(*points[0])
    for pt in points[1:]:
        p.lineTo(*pt)
    p.close()
    return p


def rect(x, y, w, h):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)])


def rrect(x, y, w, h, r):
    """Rounded rectangle with circular corners."""
    r = min(r, w / 2, h / 2)
    k = K * r
    p = Path()
    p.moveTo(x + r, y)
    p.lineTo(x + w - r, y)
    p.cubicTo(x + w - r + k, y, x + w, y + r - k, x + w, y + r)
    p.lineTo(x + w, y + h - r)
    p.cubicTo(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)
    p.lineTo(x + r, y + h)
    p.cubicTo(x + r - k, y + h, x, y + h - r + k, x, y + h - r)
    p.lineTo(x, y + r)
    p.cubicTo(x, y + r - k, x + r - k, y, x + r, y)
    p.close()
    return p


def squircle(cx, cy, size, n=5.0, steps=256):
    """Superellipse app-icon container (continuous-curvature corners)."""
    a = size / 2
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(c) ** (2 / n), c)
        y = a * math.copysign(abs(s) ** (2 / n), s)
        pts.append((cx + x, cy + y))
    return smooth_closed(pts)


def smooth_closed(pts):
    """Catmull-Rom through points -> cubic beziers (closed)."""
    p = Path()
    n = len(pts)
    p.moveTo(*pts[0])
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        p.cubicTo(*c1, *c2, *p2)
    p.close()
    return p


def arc_centerline(cx, cy, r, a0, a1, path=None, move=True):
    """Arc from angle a0 to a1 (degrees, SVG y-down: 0=+x, 90=+y/down)."""
    p = path if path is not None else Path()
    sweep = a1 - a0
    segs = max(1, int(math.ceil(abs(sweep) / 90.0)))
    da = math.radians(sweep / segs)
    t = math.radians(a0)
    if move:
        p.moveTo(cx + r * math.cos(t), cy + r * math.sin(t))
    for _ in range(segs):
        t2 = t + da
        h = 4 / 3 * math.tan(da / 4) * r
        x1, y1 = cx + r * math.cos(t), cy + r * math.sin(t)
        x2, y2 = cx + r * math.cos(t2), cy + r * math.sin(t2)
        c1 = (x1 - h * math.sin(t), y1 + h * math.cos(t))
        c2 = (x2 + h * math.sin(t2), y2 - h * math.cos(t2))
        p.cubicTo(*c1, *c2, x2, y2)
        t = t2
    return p


def line(points):
    p = Path()
    p.moveTo(*points[0])
    for pt in points[1:]:
        p.lineTo(*pt)
    return p


def stroke(path, w, cap="butt", join="miter"):
    q = Path()
    q.addPath(path)
    caps = {"butt": LineCap.BUTT_CAP, "round": LineCap.ROUND_CAP, "square": LineCap.SQUARE_CAP}
    joins = {"miter": LineJoin.MITER_JOIN, "round": LineJoin.ROUND_JOIN, "bevel": LineJoin.BEVEL_JOIN}
    q.stroke(w, caps[cap], joins[join], 4)
    return simplify(q)


def simplify(p):
    p.convertConicsToQuads()
    return pathops.simplify(p, clockwise=True)


def U(*ps):
    out = Path()
    for p in ps:
        out = pathops.op(out, p, PathOp.UNION, clockwise=True)
    return out


def D(a, *bs):
    out = a
    for b in bs:
        out = pathops.op(out, b, PathOp.DIFFERENCE, clockwise=True)
    return out


def I(a, b):
    return pathops.op(a, b, PathOp.INTERSECTION, clockwise=True)


def halfplane(nx, ny, c, big=1e5):
    """Region {nx*x + ny*y >= c} as a huge polygon."""
    # point on line closest to origin
    L = math.hypot(nx, ny)
    nx, ny, c = nx / L, ny / L, c / L
    px, py = nx * c, ny * c
    tx, ty = -ny, nx
    return poly([
        (px + tx * big, py + ty * big),
        (px + tx * big + nx * big, py + ty * big + ny * big),
        (px - tx * big + nx * big, py - ty * big + ny * big),
        (px - tx * big, py - ty * big),
    ])


def transform(p, a=1, b=0, c=0, d=1, e=0, f=0):
    q = Path()
    q.addPath(p)
    return q.transform(a, b, c, d, e, f) if hasattr(q, "transform") else q


def xf(p, sx=1, sy=1, tx=0, ty=0, rot=0, ox=0, oy=0):
    """Scale about origin, rotate (deg) about (ox,oy), then translate."""
    r = math.radians(rot)
    cs, sn = math.cos(r), math.sin(r)
    # matrix: translate(tx,ty) * translate(o) * R * translate(-o) * S
    a, b, c, d = cs * sx, sn * sx, -sn * sy, cs * sy
    e = ox - (cs * ox - sn * oy) + tx
    f = oy - (sn * ox + cs * oy) + ty
    q = Path()
    q.addPath(p)
    return q.transform(a, b, c, d, e, f)


def round_corners(p, r):
    """Round convex+concave corners by offset in/out (morphological opening/closing)."""
    if r <= 0:
        return p
    shrunk = offset(p, -r)
    return offset(shrunk, r)


def offset(p, d):
    """Outline offset by stroking and union/difference."""
    s = Path()
    s.addPath(p)
    s.stroke(abs(d) * 2, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
    s = simplify(s)
    return U(p, s) if d > 0 else D(p, s)


def fmt(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def to_d(p):
    out = []
    for verb, pts in p.segments:
        if verb == "moveTo":
            out.append("M" + " ".join(f"{fmt(x)} {fmt(y)}" for x, y in pts))
        elif verb == "lineTo":
            out.append("L" + " ".join(f"{fmt(x)} {fmt(y)}" for x, y in pts))
        elif verb == "curveTo":
            out.append("C" + " ".join(f"{fmt(x)} {fmt(y)}" for x, y in pts))
        elif verb == "qCurveTo":
            # pathops may emit implied-oncurve quad runs; expand to Q pairs
            pts = list(pts)
            *offs, on = pts
            if len(offs) == 1:
                out.append(f"Q{fmt(offs[0][0])} {fmt(offs[0][1])} {fmt(on[0])} {fmt(on[1])}")
            else:
                for i in range(len(offs)):
                    c = offs[i]
                    if i < len(offs) - 1:
                        n = offs[i + 1]
                        e = ((c[0] + n[0]) / 2, (c[1] + n[1]) / 2)
                    else:
                        e = on
                    out.append(f"Q{fmt(c[0])} {fmt(c[1])} {fmt(e[0])} {fmt(e[1])}")
        elif verb == "closePath":
            out.append("Z")
        elif verb == "endPath":
            pass
    return "".join(out)


def bounds(p):
    return p.bounds  # (xmin, ymin, xmax, ymax)
