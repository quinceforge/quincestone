"""Optical and resemblance screening for the refined symbol.

Writes ../verification/optical.{json,md} and ../verification/resemblance.{json,md}.
Needs the rasters from refined.py + render.mjs, plus 16 px rasters of the #171 drawings
(made here with the same renderer through ../build/screen-jobs.json).

Third-party marks: set THIRD_PARTY_MARKS to a directory of favicon images collected for
research. They are read locally and never copied into the repository; only scores are written.
"""
import json, math, os, subprocess, sys

from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "source"))
from geo import *   # noqa: E402,F401
import mark         # noqa: E402
import refined      # noqa: E402

ROOT = os.path.join(HERE, "..")
BUILD = os.path.join(ROOT, "build")
VER = os.path.join(ROOT, "verification")
RENDER = os.path.join(HERE, "..", "..", "source", "render.mjs")
os.makedirs(BUILD, exist_ok=True)
os.makedirs(VER, exist_ok=True)
FOREST = "#146B5A"


def svg_of(parts, vb):
    m, t = parts
    x, y, w, h = vb
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {w:g} {h:g}"><path fill="#000" d="{to_d(U(m, t))}"/></svg>'


DRAWINGS = {
    "171-master": (mark.cornerstone(), (60, 60, 880, 880)),
    "171-micro": (mark.micro(), (60, 60, 880, 880)),
    "set-master": (refined.MASTER, (60, 60, 880, 880)),
    "set-micro": (refined.MICRO, (60, 60, 880, 880)),
    "set-px16": (refined.PX16, (0, 0, 1000, 1000)),
}
SIZES = [(16, 1), (16, 2), (20, 1), (24, 1), (32, 1)]


def rasterize():
    jobs = []
    for name, (parts, vb) in DRAWINGS.items():
        p = os.path.join(BUILD, f"screen-{name}.svg")
        open(p, "w").write(svg_of(parts, vb))
        for css, dpr in SIZES:
            jobs.append({"in": p, "out": os.path.join(BUILD, f"screen-{name}-{css}@{dpr}.png"), "size": css * dpr})
        jobs.append({"in": p, "out": os.path.join(BUILD, f"screen-{name}-256.png"), "size": 256})
    jp = os.path.join(BUILD, "screen-jobs.json")
    json.dump(jobs, open(jp, "w"))
    subprocess.run(["node", RENDER, "--batch", jp], check=True)


def ink(path):
    """Coverage 0..1 per pixel from the alpha channel."""
    im = Image.open(path).convert("RGBA")
    a = im.getchannel("A")
    w, h = im.size
    return [[a.getpixel((x, y)) / 255 for x in range(w)] for y in range(h)], w, h


def components(grid, thr=0.5):
    h, w = len(grid), len(grid[0])
    seen = [[False] * w for _ in range(h)]
    sizes = []
    for y in range(h):
        for x in range(w):
            if grid[y][x] >= thr and not seen[y][x]:
                stack, n = [(x, y)], 0
                seen[y][x] = True
                while stack:
                    cx, cy = stack.pop()
                    n += 1
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and grid[ny][nx] >= thr:
                            seen[ny][nx] = True
                            stack.append((nx, ny))
                sizes.append(n)
    return sorted(sizes, reverse=True)


def counter_clear(grid):
    """Mean coverage of the central 2 x 2 device pixels (the counter)."""
    h, w = len(grid), len(grid[0])
    cy, cx = h // 2, w // 2
    vals = [grid[y][x] for y in (cy - 1, cy) for x in (cx - 1, cx)]
    return sum(vals) / len(vals)


def blurred(path, radius):
    im = Image.open(path).convert("RGBA").getchannel("A").filter(ImageFilter.GaussianBlur(radius))
    w, h = im.size
    return [[im.getpixel((x, y)) / 255 for x in range(w)] for y in range(h)]


def separation(grid):
    """Lowest coverage along the separating joint/cut, as the share of pixels needed to see two parts:
    the stone survives as its own component at a 0.5 threshold."""
    comps = components(grid)
    return len(comps), comps[:3]


def optical():
    rows = []
    for name in DRAWINGS:
        for css, dpr in SIZES:
            p = os.path.join(BUILD, f"screen-{name}-{css}@{dpr}.png")
            g, w, h = ink(p)
            n, sizes = separation(g)
            partial = sum(1 for row in g for v in row if 0.15 < v < 0.85)
            total_ink = sum(1 for row in g for v in row if v >= 0.15)
            squint = components(blurred(p, 0.6 * dpr))
            rows.append({
                "drawing": name, "css_px": css, "dpr": dpr, "device_px": w,
                "parts_at_50pct": n, "part_sizes": sizes,
                "counter_coverage": round(counter_clear(g), 2),
                "grey_edge_share": round(partial / max(total_ink, 1), 2),
                "parts_after_squint": len(squint),
            })
    json.dump(rows, open(os.path.join(VER, "optical.json"), "w"), indent=1)
    md = ["# Optical screening (computed)", "",
          "Rasterised with resvg (the #171 renderer) on a transparent background, Forest ink. Coverage is the alpha channel.",
          "", "- **Parts at 50%**: connected ink regions at a 0.5 coverage threshold. Two means the stone (or #171 tip) reads as a separate element from the ring.",
          "- **Counter coverage**: mean ink in the central 2 x 2 device pixels. 0 is a clean, open counter.",
          "- **Grey edge share**: share of inked pixels that are partial (0.15 to 0.85). Lower is crisper.",
          "- **Parts after squint**: parts remaining after a Gaussian blur of 0.6 device px per DPR, a stand-in for viewing distance and soft displays.",
          "", "| Drawing | CSS px | DPR | Parts at 50% | Counter coverage | Grey edge share | Parts after squint |",
          "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
    for r in rows:
        md.append(f"| {r['drawing']} | {r['css_px']} | {r['dpr']} | {r['parts_at_50pct']} | {r['counter_coverage']} | {r['grey_edge_share']} | {r['parts_after_squint']} |")
    open(os.path.join(VER, "optical.md"), "w").write("\n".join(md) + "\n")
    return rows


# ---------------------------------------------------------------- resemblance
N = 64


def silhouette_from_alpha(path):
    im = Image.open(path).convert("RGBA").getchannel("A")
    return im


def silhouette_from_image(path):
    """Foreground of a third-party favicon: pixels far from the dominant border colour."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    border = [im.getpixel((x, y)) for x in range(w) for y in (0, h - 1)] + [im.getpixel((x, y)) for y in range(h) for x in (0, w - 1)]
    border = [b for b in border if b[3] > 0] or [(255, 255, 255, 0)]
    br = tuple(sorted(c[i] for c in border)[len(border) // 2] for i in range(3))
    out = Image.new("L", (w, h), 0)
    for y in range(h):
        for x in range(w):
            p = im.getpixel((x, y))
            if p[3] < 64:
                continue
            d = math.sqrt(sum((p[i] - br[i]) ** 2 for i in range(3)))
            if d > 90:
                out.putpixel((x, y), 255)
    return out


def normalise(mask):
    box = mask.point(lambda v: 255 if v >= 128 else 0).getbbox()
    if not box:
        return None
    m = mask.crop(box)
    w, h = m.size
    s = max(w, h)
    sq = Image.new("L", (s, s), 0)
    sq.paste(m, ((s - w) // 2, (s - h) // 2))
    sq = sq.resize((N, N), Image.LANCZOS)
    return [1 if sq.getpixel((x, y)) >= 128 else 0 for y in range(N) for x in range(N)]


def iou(a, b):
    inter = sum(1 for x, y in zip(a, b) if x and y)
    union = sum(1 for x, y in zip(a, b) if x or y)
    return inter / union if union else 0


def residue(m):
    """Ink outside the circle inscribed in the mark's bounding square: the tail, corner or stone
    that distinguishes a Q-like mark from a plain ring."""
    c, rad = (N - 1) / 2, N / 2 * 0.97
    return [v if (math.hypot(i % N - c, i // N - c) > rad) else 0 for i, v in enumerate(m)]


def archetypes():
    """Generic, ownerless shapes that the brief asks us to move away from."""
    c = 500
    bubble = U(circle(c, c, 400), poly([(c + 200, c + 346), (c + 400, c + 400), (c + 346, c + 200)]))
    bubble = D(bubble, circle(c, c, 200))
    q_tail = U(D(circle(c, c, 400), circle(c, c, 220)), xf(rect(c - 40, c + 150, 80, 330), rot=-45, ox=c, oy=c))
    pin = D(U(circle(c, c - 60, 340), poly([(c - 250, c + 160), (c, c + 460), (c + 250, c + 160)])), circle(c, c - 60, 150))
    rsq = D(rrect(100, 100, 800, 800, 220), circle(c, c, 220))
    return {"speech bubble ring": bubble, "ring with diagonal tail (generic Q)": q_tail, "map pin": pin, "rounded-square ring": rsq}


def resemblance():
    subjects = {}
    for name in ("171-master", "set-master"):
        subjects[name] = normalise(silhouette_from_alpha(os.path.join(BUILD, f"screen-{name}-256.png")))
    refs = {}
    for name, p in archetypes().items():
        f = os.path.join(BUILD, f"arch-{name.split(' ')[0]}.svg")
        open(f, "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path d="{to_d(p)}"/></svg>')
        out = f.replace(".svg", ".png")
        subprocess.run(["node", RENDER, "--svg", f, out, "256"], check=True)
        refs[("archetype", name)] = normalise(silhouette_from_alpha(out))
    third = os.environ.get("THIRD_PARTY_MARKS")
    if third and os.path.isdir(third):
        for f in sorted(os.listdir(third)):
            if not f.startswith("fav_"):
                continue
            m = normalise(silhouette_from_image(os.path.join(third, f)))
            if m:
                refs[("third-party favicon", f[4:])] = m
    rows = []
    for (kind, name), ref in refs.items():
        rows.append({"kind": kind, "reference": name, **{s: round(iou(v, ref), 3) for s, v in subjects.items()},
                     **{f"{s}:feature": round(iou(residue(v), residue(ref)), 3) for s, v in subjects.items()}})
    rows.sort(key=lambda r: -r["171-master"])
    json.dump(rows, open(os.path.join(VER, "resemblance.json"), "w"), indent=1)
    md = ["# Resemblance screening (computed, not legal clearance)", "",
          "Silhouette overlap (intersection over union) after cropping each mark to its ink and scaling to 64 x 64.",
          "1.0 is identical, 0 is no overlap. This is a coarse screen for shape similarity. It ignores colour, meaning,",
          "market and the legal tests for likelihood of confusion, and it cannot replace a professional search.",
          "", "Archetypes are generic shapes drawn for this test. Third-party favicons were collected from public sites for",
          "research, read locally, and are not stored in this repository.", "",
          "Two scores per pair. **Silhouette** compares the whole filled shape, so any round mark scores high against any",
          "other. **Feature** compares only the ink outside the circle inscribed in each mark's bounding square: the tail,",
          "corner or stone that turns a ring into a Q, which is where a speech-bubble or pin reading comes from.", "",
          "| Kind | Reference | Silhouette #171 | Silhouette refined | Feature #171 | Feature refined |", "| --- | --- | ---: | ---: | ---: | ---: |"]
    for r in rows:
        md.append(f"| {r['kind']} | {r['reference']} | {r['171-master']:.3f} | {r['set-master']:.3f} | {r['171-master:feature']:.3f} | {r['set-master:feature']:.3f} |")
    for key, label in (("171-master:feature", "#171"), ("set-master:feature", "refined")):
        hi = max(rows, key=lambda r: r[key])
        md.append(f"\nHighest feature overlap, {label}: {hi[key]:.3f} ({hi['reference']}).")
    open(os.path.join(VER, "resemblance.md"), "w").write("\n".join(md) + "\n")
    return rows


def ico():
    fav = os.path.join(ROOT, "assets", "favicon")
    ims = [Image.open(os.path.join(fav, f"favicon-{s}.png")).convert("RGBA") for s in (48, 32, 16)]
    ims[0].save(os.path.join(fav, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[1:])


if __name__ == "__main__":
    rasterize()
    optical()
    resemblance()
    ico()
    print("screening written")
