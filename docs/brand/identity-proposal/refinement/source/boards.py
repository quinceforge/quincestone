"""Refinement boards: comparison, construction, favicon in browser tabs, colourways.

Run after refined.py and screen.py, from this directory:
  INTER_TTF=/path/to/Inter-Regular.ttf python3 boards.py
  node ../../source/render.mjs ../build/boards/tabs.html ../build/boards/tabs@1.png 720 1
  node ../../source/render.mjs ../build/boards/tabs.html ../build/boards/tabs@2.png 720 2
  for f in ../build/boards/r*.html; do node ../../source/render.mjs "$f" ../boards/$(basename "$f" .html).png 1440 2; done
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
BUILD = os.path.join(ROOT, "build")
OUT = os.path.join(BUILD, "boards")
PROP = os.path.normpath(os.path.join(ROOT, ".."))
os.makedirs(OUT, exist_ok=True)

P = json.load(open(os.path.join(BUILD, "set-stone.json")))
OPT = json.load(open(os.path.join(ROOT, "verification", "optical.json")))
RES = json.load(open(os.path.join(ROOT, "verification", "resemblance.json")))
FOREST, CHARCOAL, CHALK, DEEP, QUINCE, MINERAL = "#146B5A", "#18221E", "#F5F2E9", "#10231D", "#D9AA47", "#DFE8E1"


# Inter Regular TTF (OFL), e.g. from the Inter release archive. Falls back to system-ui when unset.
INTER = "file://" + os.environ["INTER_TTF"] if os.environ.get("INTER_TTF") else ""


def rel(path):
    return os.path.relpath(path, OUT)


CSS = f"""
@font-face {{ font-family: Inter; src: url('{INTER}'); }}
*{{box-sizing:border-box}} body{{margin:0;background:{CHALK};color:{CHARCOAL};font:16px/1.5 Inter,system-ui,sans-serif}}
.board{{width:1440px;padding:72px 80px 80px}} h1{{font-size:40px;font-weight:600;letter-spacing:-0.01em;margin:0 0 8px}}
.lede{{max-width:880px;color:#3d4a44;margin:0 0 40px}} .tag{{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#4b5a53}}
.row{{display:flex;gap:32px;align-items:flex-end}} .cell{{display:flex;flex-direction:column;gap:10px;align-items:center}}
.px{{image-rendering:pixelated}} .card{{background:#fff;border:1px solid #d8d5cc;border-radius:12px;padding:28px}}
table{{border-collapse:collapse;font-size:14px}} td,th{{padding:6px 14px;border-bottom:1px solid #e2dfd6;text-align:left}} th{{font-weight:600}}
.num{{text-align:right;font-variant-numeric:tabular-nums}} .x{{position:relative}}
.x:after{{content:'';position:absolute;inset:0;background:linear-gradient(to top right,transparent 49.3%,#B3261E 49.3%,#B3261E 50.7%,transparent 50.7%)}}
"""


def page(name, body):
    open(os.path.join(OUT, name + ".html"), "w").write(
        f"<!doctype html><html lang='en'><meta charset='utf-8'><style>{CSS}</style><body><div class='board'>{body}</div></body></html>")


def sym(parts, fill, stone=None, size=160, vb=None, bg=None):
    vb = vb or P["viewBox"]
    st = stone or fill
    bgr = f"<rect x='-2000' y='-2000' width='5000' height='5000' fill='{bg}'/>" if bg else ""
    return (f"<svg viewBox='{vb}' width='{size}' height='{size}' aria-hidden='true'>{bgr}"
            f"<path fill='{fill}' d='{parts['ring']}'/><path fill='{st}' d='{parts['stone']}'/></svg>")


# r1: comparison at device sizes, from the screening rasters
def screen_img(name, s, d):
    return f"<img class='px' src='{rel(os.path.join(BUILD, f'screen-{name}-{s}@{d}.png'))}' width='{s * 4}' height='{s * 4}'>"


rows = ""
for name, label in (("171-master", "#171 Cornerstone Q, master"), ("171-micro", "#171 Cornerstone Q, micro"),
                    ("set-master", "Set Stone, master"), ("set-micro", "Set Stone, micro"), ("set-px16", "Set Stone, 16 px drawing")):
    cells = "".join(f"<div class='cell'>{screen_img(name, s, 1)}<span class='tag'>{s} px</span></div>" for s in (16, 20, 24, 32))
    cells += f"<div class='cell'>{screen_img(name, 16, 2)}<span class='tag'>16 px @2x</span></div>"
    rows += (f"<div class='card' style='margin-bottom:20px'><div class='tag' style='margin-bottom:16px'>{label}</div>"
             f"<div class='row'>{cells}</div></div>")
page("r1-comparison", "<div class='tag'>QVS 4 refinement, board R1</div><h1>Cornerstone Q (#171) and Set Stone at screen sizes</h1>"
     "<p class='lede'>Device pixels from the screening run, magnified without smoothing (4x; the @2x column 2x). Each drawing is shown at the sizes "
     "it would be asked to work at. The Set Stone uses the master at 32 px and above, the micro drawing from 20 to 31 px and the "
     "16 px drawing at 16 px.</p>" + rows)

# r2: construction
u = 20
c = 500 + (20 - 6 * math.sqrt(2)) * u / math.sqrt(2)
lines = (
    f"<circle cx='500' cy='500' r='400' fill='none' stroke='#B3261E' stroke-width='2' stroke-dasharray='8 8'/>"
    f"<circle cx='500' cy='500' r='210' fill='none' stroke='#B3261E' stroke-width='2' stroke-dasharray='8 8'/>"
    f"<line x1='500' y1='500' x2='{500 + 400 / math.sqrt(2):.1f}' y2='{500 + 400 / math.sqrt(2):.1f}' stroke='#B3261E' stroke-width='2'/>"
    f"<rect x='{c - 160:.1f}' y='{c - 160:.1f}' width='320' height='320' fill='none' stroke='#B3261E' stroke-width='2' stroke-dasharray='4 6'/>"
    f"<rect x='100' y='100' width='800' height='800' fill='none' stroke='#8a948f' stroke-width='2'/>"
    f"<circle cx='{c:.1f}' cy='{c:.1f}' r='7' fill='#B3261E'/><circle cx='500' cy='500' r='7' fill='#B3261E'/>"
)
grid = "".join(f"<line x1='{100 + i * 40}' y1='100' x2='{100 + i * 40}' y2='900' stroke='#e2dfd6' stroke-width='1'/>"
               f"<line x1='100' y1='{100 + i * 40}' x2='900' y2='{100 + i * 40}' stroke='#e2dfd6' stroke-width='1'/>" for i in range(21))
m = P["master"]
con = (f"<svg viewBox='60 60 880 880' width='620' height='620'>{grid}<path fill='{FOREST}' fill-opacity='.9' d='{m['ring']}'/>"
       f"<path fill='{FOREST}' fill-opacity='.9' d='{m['stone']}'/>{lines}</svg>")
k = P["px16"]
px = "".join(f"<line x1='{i * 62.5}' y1='0' x2='{i * 62.5}' y2='1000' stroke='#c9c6bd' stroke-width='3'/>"
             f"<line x1='0' y1='{i * 62.5}' x2='1000' y2='{i * 62.5}' stroke='#c9c6bd' stroke-width='3'/>" for i in range(17))
px16 = (f"<svg viewBox='0 0 1000 1000' width='400' height='400'><rect width='1000' height='1000' fill='#fff'/>"
        f"<path fill='{FOREST}' d='{k['ring']}'/><path fill='{FOREST}' d='{k['stone']}'/>{px}</svg>")
spec = """<table>
<tr><th>Part</th><th>Master</th><th>Micro (20 to 31 px)</th><th>16 px drawing (16 x 16 grid)</th></tr>
<tr><td>Module</td><td>u = 20 on a 1000 artboard</td><td>same</td><td>1 px = 62.5 units</td></tr>
<tr><td>Ring outer radius</td><td>20u</td><td>20u</td><td>7.25 px</td></tr>
<tr><td>Counter radius</td><td>10.5u</td><td>10.5u</td><td>3.25 px</td></tr>
<tr><td>Stone</td><td>12u square on the 45 degree axis, outer corner on the outer circle (centre about 11.51u from the ring centre)</td><td>same</td><td>5 px square, x and y 9 to 14</td></tr>
<tr><td>Mortar joint</td><td>2u, horizontal and vertical</td><td>3u</td><td>1 px on whole pixels (8 and 15)</td></tr>
<tr><td>Silhouette</td><td colspan='2'>A circle. The stone's corner touches the outline and goes no further, so nothing reaches into the bounding square's corner.</td><td>The stone stays a whole-pixel square, so its corner reaches about 1.2 px past the curve.</td></tr>
</table>"""
page("r2-construction", "<div class='tag'>QVS 4 refinement, board R2</div><h1>Set Stone construction</h1>"
     "<p class='lede'>A square stone is set into the ring across its lower-right quarter and held by a mortar joint. The ring reads "
     "as the letter; the inlaid stone makes it a Q and names the company. The joints are axis-aligned, so on screen they land "
     "on whole pixels.</p>"
     f"<div class='row' style='align-items:flex-start;gap:48px'><div class='card'>{con}<div class='tag'>Master on the 20u grid. Dashed: outer circle, counter, stone axis</div></div>"
     f"<div style='display:flex;flex-direction:column;gap:24px'><div class='card'>{px16}<div class='tag'>16 px drawing on its pixel grid</div></div></div></div>"
     f"<div class='card' style='margin-top:32px'>{spec}</div>")

# r3: favicon in browser tabs, DPR 1 and DPR 2
TAB_CSS = """body{margin:0;font:12px/1 Inter,system-ui,sans-serif}.strip{display:flex;gap:2px;padding:8px 8px 0;}
.tab{display:flex;align-items:center;gap:8px;width:220px;height:34px;padding:0 12px;border-radius:8px 8px 0 0}
.tab img{width:16px;height:16px}"""


def tabs(src_old, src_new, dark):
    bar, tab, ink = ("#202124", "#35363a", "#e8eaed") if dark else ("#dee1e6", "#ffffff", "#1f1f1f")
    t = lambda s, lbl: f"<div class='tab' style='background:{tab};color:{ink}'><img src='{s}' alt=''>{lbl}</div>"
    return (f"<div class='strip' style='background:{bar}'>{t(src_old, 'Quincestone (#171)')}{t(src_new, 'Quincestone (Set Stone)')}"
            f"<div class='tab' style='color:{ink};opacity:.7'>Other tab</div></div>")


fav_old = os.path.join(PROP, "assets", "favicon", "favicon-micro-forest.svg")
fav_new = os.path.join(ROOT, "assets", "favicon", "favicon.svg")
tab_html = os.path.join(OUT, "tabs.html")
tab_rel = lambda p: os.path.relpath(p, OUT)
open(tab_html, "w").write(
    f"<!doctype html><meta charset='utf-8'><style>{TAB_CSS}</style><body style='width:720px'>"
    f"{tabs(tab_rel(fav_old), tab_rel(fav_new), False)}{tabs(tab_rel(fav_old), tab_rel(fav_new).replace('favicon.svg', 'favicon-16-forest.svg'), True)}</body>")
TABS = [("tabs@1.png", 1), ("tabs@2.png", 2)]
page("r3-favicon-tabs", "<div class='tag'>QVS 4 refinement, board R3</div><h1>Favicon in a browser tab strip</h1>"
     "<p class='lede'>A mock tab strip rendered by Chromium at 16 CSS px, at device pixel ratio 1 and 2, then magnified without "
     "smoothing. The light strip uses <code>favicon.svg</code>, which draws the 16 px grid version. The dark strip uses the Forest "
     "16 px drawing; <code>favicon.svg</code> switches to Mint under a dark colour scheme. This is a rendering proxy: real browser "
     "chrome on Safari, Chrome, Edge and Firefox has not been captured.</p>"
     f"<div class='card' style='margin-bottom:24px'><div class='tag' style='margin-bottom:12px'>DPR 1, 1.72x magnified</div>"
     f"<div style='height:145px;overflow:hidden'><img class='px' src='tabs@1.png' style='width:1240px'></div></div>"
     f"<div class='card'><div class='tag' style='margin-bottom:12px'>DPR 2, 1.72x CSS size</div>"
     f"<div style='height:145px;overflow:hidden'><img class='px' src='tabs@2.png' style='width:1240px'></div></div>")

# r4: colourways, approved and retired
def tile(bg, fg, stone, label, note, retired=False):
    s = sym(P["master"], fg, stone, 200)
    cls = " x" if retired else ""
    return (f"<div class='cell' style='width:280px'><div class='{cls.strip()}' style='background:{bg};border-radius:16px;padding:40px;"
            f"border:1px solid #d8d5cc'>{s}</div><b>{label}</b><span class='tag' style='text-align:center'>{note}</span></div>")


page("r4-colourways", "<div class='tag'>QVS 4 refinement, board R4</div><h1>Colourways</h1>"
     "<p class='lede'>Quince is an accent for the stone only and only on Charcoal or Deep Forest, where it measures 7.61:1 and "
     "7.65:1. The Forest symbol with a Quince stone measured 2.98:1 between the two inks, below the 3:1 "
     "minimum for graphical objects (WCAG 1.4.11), so the stone does not separate reliably from the ring. That treatment is SUPERSEDED.</p>"
     "<div class='row' style='flex-wrap:wrap;gap:28px'>"
     + tile(CHALK, FOREST, None, "Forest on Chalk", "Primary")
     + tile("#ffffff", CHARCOAL, None, "Charcoal on White", "One colour")
     + tile(FOREST, CHALK, None, "Chalk on Forest", "App icon field")
     + tile(CHARCOAL, CHALK, QUINCE, "Chalk and Quince on Charcoal", "Accent, 7.61:1 stone to field")
     + tile(DEEP, CHALK, QUINCE, "Chalk and Quince on Deep Forest", "Accent, 7.65:1 stone to field")
     + tile(CHALK, FOREST, QUINCE, "Forest and Quince", "SUPERSEDED, 2.98:1 stone to ring", retired=True)
     + "</div>")

json.dump(TABS, open(os.path.join(OUT, "tabs.json"), "w"))
print("boards html written to", OUT)
