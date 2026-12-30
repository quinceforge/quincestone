"""Presentation boards for the Quincestone identity proposal (HTML -> PNG)."""
import math, os, re, subprocess, sys
import mark, concepts
from geo import *
from build import PAL, DIST, symbol_svg, lockup_svg, icon_svg, wordmark_svg, construction_guides, inter_path, MAIN, TIP, MMAIN, MTIP, FULL, PRODUCTS

OUT = "boards"
os.makedirs(OUT, exist_ok=True)
REPO = os.environ.get("QUINCESTONE_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../..")))


def f(rel):
    return open(os.path.join(DIST, rel)).read()


def box(svg, w, h=None, extra=""):
    h = h or w
    return f'<div class="svgbox" style="width:{w}px;height:{h}px;{extra}">{svg}</div>'


CSS = f"""
*{{box-sizing:border-box}}body{{margin:0;background:{PAL['mineral']};color:{PAL['charcoal']};font:15px/1.45 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}}
.page{{width:1440px;padding:64px 72px 72px}}
.eyebrow{{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:{PAL['forest']};font-weight:600}}
h1{{font-size:40px;line-height:1.1;font-weight:500;letter-spacing:-.02em;margin:10px 0 10px}}
.lede{{font-size:17px;color:#46524c;max-width:880px;margin:0 0 36px}}
h3{{font-size:13px;font-weight:600;margin:0 0 12px;letter-spacing:.02em}}
.note{{font-size:13px;color:#56625c}}
.svgbox{{display:flex;align-items:center;justify-content:center}}.svgbox svg{{width:100%;height:100%;display:block}}
.card{{background:#fff;border-radius:10px;padding:24px}}
.grid{{display:grid;gap:16px}}
.tag{{display:inline-block;font-size:11px;font-weight:600;padding:3px 8px;border-radius:99px;letter-spacing:.03em}}
.keep{{background:#dcefe7;color:{PAL['forest']}}}.drop{{background:#f3e3e1;color:#8a2c25}}.win{{background:{PAL['forest']};color:#fff}}
table{{border-collapse:collapse;width:100%;font-size:14px}}td,th{{padding:10px 12px;border-bottom:1px solid #e3e7e2;text-align:left}}th{{font-size:12px;color:#56625c;font-weight:600}}
.px img{{image-rendering:pixelated}}
"""


def page(name, eyebrow, title, lede, body, width=1440):
    html = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body><div class="page" style="width:{width}px"><div class="eyebrow">{eyebrow}</div><h1>{title}</h1><p class="lede">{lede}</p>{body}</div></body></html>'
    p = os.path.join(OUT, f"{name}.html")
    open(p, "w").write(html)
    subprocess.run(["node", "render.mjs", p, os.path.join(OUT, f"{name}.png"), str(width), "2"], check=True)


def sym(fg, accent=None, micro=False):
    return symbol_svg(fg, accent, micro)


def lock(kind, fg, sfg=None, desc=None, pad=0):
    return lockup_svg(kind, fg, sfg, desc, pad=pad)[0]


def lockbox(kind, fg, sfg, desc, h):
    svg, wd, ht = lockup_svg(kind, fg, sfg, desc)
    return box(svg, round(h * wd / ht), h)


# ------------------------------------------------------------------ 01 audit
def board_audit():
    files = [("apps/web/public/quincestone-symbol.svg", "Web favicon / symbol", "Hexagon outline with three teal bars. Generic tech-badge geometry; bars read as a menu icon at small size."),
             ("apps/web/public/quincestone-mark.svg", "Web + Shop Q mark", "Gold ring and detached tail on navy. Clear Q, but the construction is a default circle + line, and navy/gold sit outside the proposed palette."),
             ("apps/web/public/quincestone-logo.svg", "Web logo", "Hexagon badge + live text set in Inter/Arial with wide tracking. The wordmark is typed, not drawn, so it renders differently per machine."),
             ]
    cells = ""
    for rel, name, note in files:
        svg = open(os.path.join(REPO, rel)).read()
        wide = "logo" in rel
        cells += f'<div class="card"><h3>{name}</h3>{box(svg, 320 if wide else 140, 62 if wide else 140)}<p class="note" style="margin-top:14px"><code>{rel}</code><br>{note}</p></div>'
    ui = open(os.path.join(REPO, "packages/ui/src/brand-signature.tsx")).read()
    dq = re.search(r'QuincestoneQMark.*?d="([^"]+)"', ui, re.S).group(1)
    dw = re.findall(r'<path d="([^"]+)"', ui)
    qmark = f'<svg viewBox="0 0 36 36"><path fill="#18221E" fill-rule="evenodd" d="{dq}"/></svg>'
    cells += f'<div class="card"><h3>packages/ui QuincestoneQMark</h3>{box(qmark, 140)}<p class="note" style="margin-top:14px"><code>packages/ui/src/brand-signature.tsx</code><br>A fourth Q, drawn differently again, used by the corporate header wordmark.</p></div>'
    body = f'<div class="grid" style="grid-template-columns:repeat(4,1fr)">{cells}</div>'
    body += f'''<div class="card" style="margin-top:16px"><h3>Findings</h3><p class="note" style="font-size:14px">Four marks, three colour systems (charcoal + teal, navy + gold, and the proposed Forest palette) and one typed wordmark serve the same company today. None of them can stand without the name, and none has a protected construction. The proposal below replaces all four with one master symbol and one drawn wordmark. <b>The current production assets stay in place until the new identity is approved.</b></p></div>'''
    page("01-audit", "01 / Audit", "Current identity: four marks, no master.", "Inventory of every logo asset in the repository on main. Nothing here is modified by this proposal.", body)


# ------------------------------------------------------------------ 02 concepts
VERDICT = {
    "c1-sculpted-q": ("drop", "Evolved", "The strongest silhouette, but alone it reads as a chat bubble or map pin. Its outline became the base of the Cornerstone Q."),
    "c2-quince-stone": ("drop", "Rejected", "Organic but generic. The spur reads as a magnifying-glass handle, which the brief rules out."),
    "c3-intelligent-q": ("keep", "Shortlisted", "Intent leaves the core through a deliberate opening. Clear and elegant, but tail-through-bowl Qs are common."),
    "c4-connected-form": ("drop", "Rejected", "Two offset halves for customer and business. Reads as a sync / refresh icon first."),
    "c5-precision-mark": ("drop", "Rejected", "Cut-stone facets and a blade tail. The octagon reads as a stop sign or hex nut."),
    "c6b-cut-keel": ("win", "Recommended", "A ring set into a cornerstone, separated by one decisive cut. The cut is the Q tail."),
    "c7-operating-q": ("keep", "Shortlisted", "Intent, Decision, Action, Outcome as four stones; the outcome is squared. Strong meaning, but a crosshair risk."),
}


def board_concepts():
    order = ["c1-sculpted-q", "c2-quince-stone", "c3-intelligent-q", "c4-connected-form", "c5-precision-mark", "c6b-cut-keel", "c7-operating-q"]
    names = {"c1-sculpted-q": "1  Sculpted Q", "c2-quince-stone": "2  Quince Stone", "c3-intelligent-q": "3  Intelligent Q", "c4-connected-form": "4  Connected Form",
             "c5-precision-mark": "5  Precision Mark", "c6b-cut-keel": "6  Signature: Cornerstone Q", "c7-operating-q": "7  Operating Q"}
    cells = ""
    for k in order:
        parts = concepts.CONCEPTS[k][2]()
        cls, verdict, note = VERDICT[k]
        big = concepts.svg(parts, fg=PAL["forest"], pad=80)
        inv = concepts.svg(parts, fg=PAL["chalk"], pad=80)
        tiny = concepts.svg(parts, fg=PAL["charcoal"], pad=40)
        cells += f'''<div class="card" style="padding:20px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h3 style="margin:0">{names[k]}</h3><span class="tag {cls}">{verdict}</span></div>
<div style="display:flex;gap:10px;align-items:center">{box(big,170,170,"background:"+PAL['chalk']+";border-radius:6px")}{box(inv,110,110,"background:"+PAL['charcoal']+";border-radius:6px")}<div style="display:flex;flex-direction:column;gap:10px;align-items:center">{box(tiny,32)}{box(tiny,16)}</div></div>
<p class="note" style="margin:12px 0 0">{note}</p></div>'''
    body = f'<div class="grid" style="grid-template-columns:repeat(3,1fr)">{cells}</div>'
    page("02-concepts", "02 / Exploration", "Seven original directions, three carried forward.", "Every concept is built from first principles on a 1000-unit grid with boolean geometry. Small renders are real 32 px and 16 px vectors.", body)


# ------------------------------------------------------------------ 03 shortlist + evaluation
def board_shortlist():
    cands = [("Cornerstone Q", mark.cornerstone(), "win"), ("Open Orbit", mark.orbit(), "keep"), ("Operating Q", mark.operating(), "keep")]
    rows = ""
    for name, (m, t), cls in cands:
        def s(fg, ac=None, bg=None):
            return mark.parts_svg(m, t, fg, ac, bg, vb=(40, 40, 920, 920))
        icon_bg = PAL["forest"]
        icon = f'<div style="width:120px;height:120px;border-radius:27px;background:{icon_bg};display:flex;align-items:center;justify-content:center">{box(s(PAL["chalk"]),70)}</div>'
        pxs = "".join(box(s(PAL["charcoal"]), z) for z in (16, 24, 32, 48))
        rows += f'''<div class="card" style="display:flex;gap:22px;align-items:center;padding:20px"><div style="width:150px"><h3>{name}</h3><span class="tag {cls}">{"Recommended" if cls=="win" else "Shortlist"}</span></div>
{box(s(PAL["forest"]),150,150,"background:"+PAL['chalk']+";border-radius:6px")}{box(s(PAL["chalk"],PAL["quince"]),150,150,"background:"+PAL['deep-forest']+";border-radius:6px")}{box(s("#000"),150,150,"background:#fff;border-radius:6px;border:1px solid #e3e7e2")}{icon}
<div style="display:flex;gap:14px;align-items:flex-end">{pxs}</div></div>'''
    crit = [("Originality and distinctiveness", 20, (8, 6, 8)), ("Memorability and silhouette", 20, (9, 7, 7)), ("Global brand authority", 15, (9, 8, 6)),
            ("App icon effectiveness", 15, (9, 7, 6)), ("Smoothness and optical refinement", 10, (9, 9, 7)), ("Ecosystem adaptability", 10, (9, 8, 8)),
            ("Small-size legibility", 5, (8, 7, 5)), ("Production simplicity", 5, (9, 10, 7))]
    tot = [sum(wt * sc[i] for _, wt, sc in crit) / 100 for i in range(3)]
    tr = "".join(f"<tr><td>{c}</td><td>{wt}%</td>" + "".join(f"<td>{v}</td>" for v in sc) + "</tr>" for c, wt, sc in crit)
    tr += "<tr><td><b>Weighted score / 10</b></td><td>100%</td>" + "".join(f"<td><b>{t:.2f}</b></td>" for t in tot) + "</tr>"
    risks = "<tr><td>Main risk</td><td></td><td>Outline alone can read as a speech bubble or map pin. The cut is mandatory at 32 px and above.</td><td>Tail-through-bowl Qs are common (Quizlet, Qonto family).</td><td>Crosshair or lifebuoy reading. Gaps fill in below 24 px.</td></tr>"
    body = rows.replace("</div>\n<div", "</div><div") + f'''<div class="card" style="margin-top:16px"><h3>Weighted evaluation</h3><table><tr><th>Criterion</th><th>Weight</th><th>Cornerstone Q</th><th>Open Orbit</th><th>Operating Q</th></tr>{tr}{risks}</table></div>'''
    body = f'<div class="grid">{body}</div>'
    page("03-shortlist", "03 / Shortlist and evaluation", "Three refined candidates, one clear lead.", "Scored against the mandate's weighted framework. The scores challenge the lead as well: the Cornerstone Q's silhouette risk is real and is managed by making the cut part of the protected construction.", body)


# ------------------------------------------------------------------ 04 master identity
def board_master():
    hl = lock("horizontal", PAL["charcoal"], PAL["forest"])
    hd = lock("horizontal", PAL["chalk"], PAL["chalk"])
    st = lock("stacked", PAL["charcoal"], PAL["forest"])
    sd = lock("stacked", PAL["chalk"], PAL["chalk"])
    hb = lock("horizontal", "#000")
    hw = lock("horizontal", "#fff")
    body = f'''<div class="grid" style="grid-template-columns:1.2fr 1fr">
<div class="card" style="background:{PAL['chalk']};display:flex;align-items:center;justify-content:center;height:520px">{box(sym(PAL['forest']),330)}</div>
<div class="grid" style="grid-template-rows:1fr 1fr"><div class="card" style="background:{PAL['deep-forest']};display:flex;align-items:center;justify-content:center">{box(sym(PAL['chalk'],PAL['quince']),180)}</div>
<div class="grid" style="grid-template-columns:1fr 1fr"><div class="card" style="display:flex;align-items:center;justify-content:center">{box(sym('#000'),120)}</div><div class="card" style="background:#000;display:flex;align-items:center;justify-content:center">{box(sym('#fff'),120)}</div></div></div></div>
<div class="card" style="margin-top:16px;padding:44px 48px"><h3>Drawn wordmark: title case, custom monoline construction</h3>{box(wordmark_svg(PAL['charcoal']),900,128,"justify-content:flex-start")}
<div style="display:flex;gap:48px;align-items:center;margin-top:26px">{box(wordmark_svg(PAL['charcoal']),240,34)}{box(wordmark_svg(PAL['charcoal']),120,17)}{box(wordmark_svg(PAL['charcoal']),72,10.5)}<span class="note">240 / 120 / 72 px</span></div></div>
<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:16px">
<div class="card" style="background:{PAL['chalk']};height:200px;display:flex;align-items:center;justify-content:center">{box(hl,460,80)}</div>
<div class="card" style="background:{PAL['charcoal']};height:200px;display:flex;align-items:center;justify-content:center">{box(hd,460,80)}</div>
<div class="card" style="background:#fff;height:300px;display:flex;align-items:center;justify-content:center">{box(st,300,220)}</div>
<div class="card" style="background:{PAL['forest']};height:300px;display:flex;align-items:center;justify-content:center">{box(sd,300,220)}</div>
<div class="card" style="background:#fff;height:150px;display:flex;align-items:center;justify-content:center;border:1px solid #e3e7e2">{box(hb,360,62)}</div>
<div class="card" style="background:#000;height:150px;display:flex;align-items:center;justify-content:center">{box(hw,360,62)}</div></div>'''
    page("04-master", "04 / Master identity", "The Cornerstone Q.", "A ring for relationship and continuity, squared in one quadrant as the cornerstone of commerce, separated by a single 45-degree cut: the moment intent becomes an outcome. The cut is also the tail of the Q. Wordmark: drawn monoline lettering whose capital repeats the cut.", body)


# ------------------------------------------------------------------ 05 construction
def board_construction():
    guides = construction_guides(stroke_w=2.2)
    cs = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path fill="{PAL['forest']}" opacity=".92" d="{to_d(MAIN)}"/><path fill="{PAL['forest']}" opacity=".92" d="{to_d(TIP)}"/><g fill="none" stroke="{PAL['quince']}">{guides}</g></svg>'''
    labels = [(500, 82, "40u square: 100 to 900"), (790, 230, "R = 20u"), (500, 745, "r = 10u"), (845, 715, "cut 2u"), (870, 840, "legs 12u"), (900, 935, "keel radius 1.5u"), (190, 210, "45-degree axis")]
    lab = "".join(f'<div style="position:absolute;left:{x/1000*620}px;top:{y/1000*620}px;transform:translate(-50%,-50%);background:{PAL["charcoal"]};color:#fff;font-size:11px;padding:2px 7px;border-radius:4px;white-space:nowrap">{t}</div>' for x, y, t in labels)
    # clear space diagram
    svg_l, wd, ht = lockup_svg("horizontal", PAL["charcoal"], PAL["forest"])
    X = 200  # 10u in lockup units
    cl = svg_l.replace('role="img">', 'role="img">', 1)
    clear = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-X-40} {-X-40} {wd+2*X+80} {ht+2*X+80}"><rect x="{-X}" y="{-X}" width="{wd+2*X}" height="{ht+2*X}" fill="none" stroke="{PAL['quince']}" stroke-width="10" stroke-dasharray="40 26"/>
<rect x="0" y="0" width="{wd}" height="{ht}" fill="none" stroke="{PAL['mint']}" stroke-width="6"/>
<g fill="{PAL['quince']}" opacity=".35"><rect x="{-X}" y="0" width="{X}" height="{ht}"/><rect x="{wd}" y="0" width="{X}" height="{ht}"/><rect x="0" y="{-X}" width="{wd}" height="{X}"/><rect x="0" y="{ht}" width="{wd}" height="{X}"/></g>
{re.sub(r"^<svg[^>]*>|</svg>$", "", svg_l)}</svg>'''
    mins = f'''<table><tr><th>Asset</th><th>Digital minimum</th><th>Print minimum</th></tr>
<tr><td>Symbol (master, with 2u cut)</td><td>32 px</td><td>8 mm</td></tr><tr><td>Symbol (micro, 3.5u cut)</td><td>16 to 31 px</td><td>4 to 8 mm</td></tr>
<tr><td>Horizontal lockup</td><td>120 px wide</td><td>30 mm wide</td></tr><tr><td>Stacked lockup</td><td>72 px wide</td><td>20 mm wide</td></tr><tr><td>Wordmark alone</td><td>72 px wide</td><td>18 mm wide</td></tr></table>'''
    body = f'''<div class="grid" style="grid-template-columns:620px 1fr;align-items:start"><div class="card" style="padding:0;position:relative;width:620px;height:620px;background:#fff">{box(cs,620)}{lab}</div>
<div class="grid"><div class="card"><h3>Geometry (module u = 20 on a 1000-unit artboard)</h3><table>
<tr><td>Outer ring</td><td>R = 20u, centre (500, 500)</td></tr><tr><td>Counter</td><td>r = 10u, concentric; ring weight = 10u</td></tr>
<tr><td>Cornerstone</td><td>lower-right quadrant squared to the 40u bounding square</td></tr><tr><td>Keel corner</td><td>1.5u radius; all other corners sharp</td></tr>
<tr><td>Cut</td><td>perpendicular to the 45-degree axis, 2u wide (micro 3.5u)</td></tr><tr><td>Separated cornerstone</td><td>right isosceles, 12u legs (micro 13u)</td></tr>
<tr><td>Optical centre</td><td>mass centroid sits 0.8u down-right; shift -0.5u up-left inside containers</td></tr></table></div>
<div class="card"><h3>Clear space: 10u on every side (the ring weight)</h3>{box(clear,560,170)}</div><div class="card"><h3>Minimum sizes</h3>{mins}</div></div></div>'''
    page("05-construction", "05 / Construction", "Geometry you can rebuild with a compass and a straightedge.", "Every dimension is a whole multiple of one module. The 40u silhouette square makes icon framing exact on every platform.", body)


# ------------------------------------------------------------------ 06 app icons
def board_icons():
    primary = f("app-icon/ios/quincestone-app-icon-forest-1024.svg")
    alts = [("forest", "Primary: Forest"), ("forest-quince", "Expressive: Quince cornerstone"), ("charcoal", "Charcoal"), ("deep-forest", "Deep Forest + Quince"), ("chalk", "Chalk"), ("mono-black", "Mono")]
    alt_cells = "".join(f'<div style="text-align:center"><div style="width:116px;height:116px;border-radius:26px;overflow:hidden;margin:0 auto">{box(f(f"app-icon/ios/quincestone-app-icon-{k}-1024.svg"),116)}</div><p class="note">{n}</p></div>' for k, n in alts)
    sizes = [16, 24, 32, 48, 64, 128, 256]
    srow = "".join(f'<div style="text-align:center"><img src="../dist/app-icon/desktop/quincestone-desktop-{s}.png" style="width:{s}px;height:{s}px;image-rendering:{"pixelated" if s<=32 else "auto"}"><p class="note">{s}</p></div>' for s in sizes)
    big = "".join(f'<div style="text-align:center"><img src="../dist/app-icon/desktop/quincestone-desktop-{s}.png" style="width:{s*4}px;height:{s*4}px;image-rendering:pixelated"><p class="note">{s} px x4</p></div>' for s in (16, 24, 32))
    andr = f("app-icon/android/ic_launcher_foreground.svg")
    mask_demo = ""
    for shape, rad in (("circle", "50%"), ("squircle", "30%"), ("rounded square", "16%"), ("teardrop", "50% 50% 50% 16%")):
        mask_demo += f'<div style="text-align:center"><div style="width:104px;height:104px;border-radius:{rad};overflow:hidden;background:{PAL["forest"]};margin:0 auto;position:relative">{box(andr,144,144,"position:absolute;left:-20px;top:-20px")}</div><p class="note">{shape}</p></div>'
    maskable = f'<div style="position:relative;width:120px;height:120px;flex:none">{box(f("app-icon/pwa/maskable.svg"),120)}<div style="position:absolute;inset:12px;border:2px dashed {PAL["quince"]};border-radius:50%"></div></div>'
    body = f'''<div class="grid" style="grid-template-columns:420px minmax(0,1fr);align-items:stretch"><div class="card" style="display:flex;align-items:center;justify-content:center;background:#fff"><div style="width:300px;height:300px;border-radius:68px;overflow:hidden;box-shadow:0 18px 40px rgba(16,35,29,.18)">{box(primary,300)}</div></div>
<div class="card"><h3>Icon family</h3><div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px">{alt_cells}</div></div></div>
<div class="grid" style="grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);margin-top:16px"><div class="card px"><h3>Desktop / favicon sizes at 1x (micro cut below 32 px)</h3><div style="display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap">{srow}</div><div style="display:flex;gap:24px;align-items:flex-end;margin-top:18px">{big}</div></div>
<div class="card"><h3>Android adaptive masks (66dp safe zone) and PWA maskable (40% safe radius)</h3><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">{mask_demo}{maskable}</div><p class="note" style="margin-top:14px">The keel corner is the farthest point from centre, so every platform export is fitted by that point, not by the bounding box. iOS 18 dark and tinted variants are included.</p></div></div>'''
    page("06-app-icons", "06 / App icon", "A primary brand asset, not an adaptation.", "Flat Chalk symbol on Forest. No gradients, no depth effects. Fitted per platform mask and safe area, and hinted with a wider micro cut for 16 to 24 px.", body)


def placeholder_icon(i):
    cols = ["#E8E4DA", "#C9D6CF", "#2E3A35", "#B9C4BE", "#E3D3B0", "#9FB3AA", "#3E4B45", "#D8DED9", "#556159", "#F0EDE5", "#7F8F87", "#CED8D2"]
    shapes = ['<circle cx="50" cy="50" r="20" fill="#fff" opacity=".85"/>', '<rect x="30" y="30" width="40" height="40" rx="6" fill="#fff" opacity=".85"/>',
              '<path d="M50 26 74 70H26Z" fill="#fff" opacity=".85"/>', '<path d="M28 40h44M28 52h44M28 64h30" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".85"/>']
    return f'<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="{cols[i % len(cols)]}"/>{shapes[i % 4]}</svg>'


def board_homescreen():
    icon = f("app-icon/ios/quincestone-app-icon-forest-1024.svg")
    names = ["Mail", "Calendar", "Photos", "Camera", "Maps", "Weather", "Notes", "Music", "Files", "Settings", "Wallet", "Clock", "Books", "Health", "Quincestone", "News"]
    cells = ""
    for i, n in enumerate(names):
        ic = icon if n == "Quincestone" else placeholder_icon(i)
        cells += f'<div style="text-align:center"><div style="width:58px;height:58px;border-radius:13px;overflow:hidden;margin:0 auto">{box(ic,58)}</div><div style="color:#fff;font-size:11px;margin-top:6px">{n}</div></div>'
    phone = f'''<div style="width:340px;height:700px;border-radius:52px;background:linear-gradient(160deg,#2b3a34,#10231D 70%);padding:84px 22px;box-shadow:0 0 0 10px #0b0f0d,0 30px 60px rgba(0,0,0,.25)"><div style="display:grid;grid-template-columns:repeat(4,1fr);row-gap:22px">{cells}</div>
<div style="margin-top:118px;background:rgba(255,255,255,.18);border-radius:30px;padding:14px 18px;display:flex;justify-content:space-between">{''.join(f'<div style="width:58px;height:58px;border-radius:14px;overflow:hidden">{box(placeholder_icon(j+3),58)}</div>' for j in range(4))}</div></div>'''
    anames = ["Mail", "Calendar", "Photos", "Camera", "Maps", "Weather", "Notes", "Music", "Files", "Quincestone", "Wallet", "Clock"]
    acells = "".join(f'<div style="text-align:center"><div style="width:56px;height:56px;border-radius:50%;overflow:hidden;margin:0 auto">{box(f("app-icon/android/ic_launcher_round.svg") if n=="Quincestone" else placeholder_icon(i+5),56)}</div><div style="color:#18221E;font-size:11px;margin-top:6px">{n}</div></div>' for i, n in enumerate(anames))
    android = f'''<div style="width:340px;height:700px;border-radius:40px;background:linear-gradient(180deg,#DFE8E1,#F5F2E9);padding:90px 26px;box-shadow:0 0 0 10px #0b0f0d,0 30px 60px rgba(0,0,0,.25)"><div style="display:grid;grid-template-columns:repeat(4,1fr);row-gap:24px">{acells}</div></div>'''
    tab = f'''<div class="card" style="padding:0;overflow:hidden;width:560px"><div style="background:#dfe3e0;padding:10px 12px 0;display:flex;gap:6px"><div style="background:#fff;border-radius:10px 10px 0 0;padding:9px 14px;display:flex;align-items:center;gap:9px;font-size:13px;width:230px"><img src="../dist/favicon/favicon-16.png" style="width:16px;height:16px;image-rendering:pixelated">Quincestone</div><div style="padding:9px 14px;display:flex;align-items:center;gap:9px;font-size:13px;color:#56625c">{box(placeholder_icon(2),16)}Another tab</div></div><div style="padding:12px 16px;font-size:13px;color:#56625c;border-bottom:1px solid #eee">quincestone.com</div><div style="height:90px"></div></div>'''
    body = f'<div style="display:flex;gap:60px;align-items:flex-start">{phone}{android}<div class="grid">{tab}<div class="card" style="width:560px"><h3>Neighbouring icons are neutral placeholders</h3><p class="note">No third-party marks are reproduced. The Quincestone icon is shown at true home-screen size: 58 px iOS, 56 px Android, 16 px browser tab.</p></div></div></div>'
    page("07-home-screen", "07 / In context", "On the home screen and in the tab bar.", "Recognisable at a glance among dense icon grids, and still a Q at 16 px.", body)


# ------------------------------------------------------------------ 08 ecosystem
def board_ecosystem():
    cells = ""
    for p in ["Quincestone"] + PRODUCTS:
        desc = None if p == "Quincestone" else p
        cells += f'<div class="card" style="background:#fff;height:120px;display:flex;align-items:center;padding:0 40px">{lockbox("horizontal", PAL["charcoal"], PAL["forest"], desc, 46)}</div>'
        cells += f'<div class="card" style="background:{PAL["charcoal"]};height:120px;display:flex;align-items:center;padding:0 40px">{lockbox("horizontal", PAL["chalk"], PAL["chalk"], desc, 46)}</div>'
    stacked = "".join(f'<div class="card" style="display:flex;align-items:center;justify-content:center;height:230px">{box(lock("stacked", PAL["charcoal"], PAL["forest"], p),190,170)}</div>' for p in ["Shop", "Business OS", "Deals", "Edge"])
    body = f'<div class="grid" style="grid-template-columns:1fr 1fr">{cells}</div><div class="grid" style="grid-template-columns:repeat(4,1fr);margin-top:16px">{stacked}</div>'
    page("08-ecosystem", "08 / Ecosystem", "One symbol. Products are named, not re-branded.", "Every product uses the same master symbol and drawn wordmark. The descriptor is outlined Inter Regular with its cap height set to 82% of the wordmark x-height. No product colours, no sub-symbols.", body)


# ------------------------------------------------------------------ 09 digital applications
def board_digital():
    hl = lock("horizontal", PAL["charcoal"], PAL["forest"])
    shop = lock("horizontal", PAL["charcoal"], PAL["forest"], "Shop")
    bos_dark = lock("horizontal", PAL["chalk"], PAL["chalk"], "Business OS")
    nav = lambda items, col: "".join(f'<span style="color:{col}">{i}</span>' for i in items)
    web = f'''<div class="card" style="padding:0;overflow:hidden"><div style="height:76px;background:{PAL['chalk']};display:flex;align-items:center;justify-content:space-between;padding:0 40px;border-bottom:1px solid #e6e2d6">{lockbox("horizontal", PAL["charcoal"], PAL["forest"], None, 32)}<div style="display:flex;gap:30px;font-size:14px">{nav(["Platform","Business","Commerce","About"],PAL['charcoal'])}</div><span style="background:{PAL['forest']};color:#fff;padding:9px 16px;border-radius:6px;font-size:14px;font-weight:500">Create account</span></div>
<div style="background:{PAL['chalk']};padding:56px 40px 64px"><div class="eyebrow">quincestone.com</div><div style="font-size:44px;font-weight:500;letter-spacing:-.02em;max-width:620px;line-height:1.08;margin-top:10px">Intent into outcomes.</div></div></div>'''
    shopnav = f'''<div class="card" style="padding:0;overflow:hidden"><div style="height:68px;background:#fff;display:flex;align-items:center;gap:28px;padding:0 32px;border-bottom:1px solid #eceee9">{lockbox("horizontal", PAL["charcoal"], PAL["forest"], "Shop", 30)}<div style="flex:1;height:38px;border:1px solid #d9ddd8;border-radius:8px;display:flex;align-items:center;padding:0 14px;color:#8a948e;font-size:14px">Search products</div><div style="display:flex;gap:22px;font-size:14px">{nav(["Account","Cart"],PAL['charcoal'])}</div></div><div style="height:46px;background:{PAL['chalk']};display:flex;gap:26px;align-items:center;padding:0 32px;font-size:13px">{nav(["Collections","Ready Lab","Shipping and returns"],PAL['charcoal'])}</div></div>'''
    side = "".join(f'<div style="padding:9px 12px;border-radius:6px;font-size:14px;{"background:rgba(245,242,233,.10);color:#fff" if i==0 else "color:#b9c6bf"}">{t}</div>' for i, t in enumerate(["Command Center", "Interactions", "Escalations", "Knowledge", "Policies", "Workflows", "Settings"]))
    blocks = "".join(f'<div style="background:#fff;border:1px solid #e3e7e2;border-radius:8px;height:{h}px;padding:16px"><div style="width:120px;height:10px;background:#e3e7e2;border-radius:3px"></div><div style="width:200px;height:8px;background:#eef1ed;border-radius:3px;margin-top:12px"></div></div>' for h in (120, 120, 120))
    bos = f'''<div class="card" style="padding:0;overflow:hidden;display:flex;height:430px"><div style="width:250px;background:{PAL['deep-forest']};padding:22px 16px"><div style="margin:4px 6px 26px">{lockbox("horizontal", PAL["chalk"], PAL["chalk"], "Business OS", 17)}</div>{side}</div><div style="flex:1;background:#F7F8F6;padding:28px 32px"><div style="font-size:12px;color:#6b746f">Workspace</div><div style="font-size:22px;font-weight:500;margin:4px 0 20px">Command Center</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px">{blocks}</div><p class="note" style="margin-top:18px">Content blocks are layout placeholders, not product data.</p></div></div>'''
    av = f("social/quincestone-avatar-forest.svg")
    social = f'''<div class="card"><h3>Social avatars (circle-safe)</h3><div style="display:flex;gap:26px;align-items:center">{''.join(f'<div style="width:{s}px;height:{s}px;border-radius:50%;overflow:hidden">{box(av,s)}</div>' for s in (120,64,40,28))}<div style="width:{120}px;height:120px;border-radius:50%;overflow:hidden">{box(f("social/quincestone-avatar-charcoal.svg"),120)}</div><div style="width:120px;height:120px;border-radius:24px;overflow:hidden">{box(f("social/quincestone-avatar-chalk.svg"),120)}</div></div>
<div style="display:flex;gap:14px;align-items:center;margin-top:22px;padding-top:18px;border-top:1px solid #eee"><div style="width:48px;height:48px;border-radius:50%;overflow:hidden">{box(av,48)}</div><div><div style="font-weight:600">Quincestone</div><div class="note">@handle</div></div></div></div>'''
    og = f'<div class="card"><h3>Open Graph image 1200 x 630</h3>{box(f("social/quincestone-og-1200x630.svg"),560,294)}</div>'
    body = f'<div class="grid">{web}{shopnav}{bos}<div class="grid" style="grid-template-columns:1fr 1fr">{social}{og}</div></div>'
    page("09-digital", "09 / Digital applications", "Corporate header, Shop, Business OS and social.", "Realistic sizes: 32 px header lockup, 30 px Shop lockup, 17 px compact lockup in the Business OS sidebar.", body)


# ------------------------------------------------------------------ 10 physical applications
def board_physical():
    hl = lock("horizontal", PAL["charcoal"], PAL["forest"])
    hd = lock("horizontal", PAL["chalk"], PAL["chalk"])
    W_, H_, D_ = 250, 250, 170
    face = lambda w_, h_, tr, bg, inner="": f'<div style="position:absolute;width:{w_}px;height:{h_}px;left:{(W_-w_)/2}px;top:{(H_-h_)/2}px;background:{bg};transform:{tr};display:flex;align-items:center;justify-content:center;backface-visibility:hidden">{inner}</div>'
    front = face(W_, H_, f"translateZ({D_/2}px)", PAL['chalk'], box(sym(PAL['forest']), 104) + f'<div style="position:absolute;left:20px;bottom:18px">{box(f("wordmark/quincestone-wordmark-charcoal.svg"),104,15)}</div>')
    side = face(D_, H_, f"rotateY(90deg) translateZ({W_/2}px)", "#e6e1d2", f'<div style="transform:rotate(-90deg)">{box(f("wordmark/quincestone-wordmark-forest.svg"),180,25)}</div>')
    top = face(W_, D_, f"rotateX(90deg) translateZ({H_/2}px)", "#efebdf", box(sym(PAL['forest']), 46))
    pack = f'<div style="perspective:1500px;width:330px;height:330px;display:flex;align-items:center;justify-content:center"><div style="position:relative;width:{W_}px;height:{H_}px;transform-style:preserve-3d;transform:rotateX(-18deg) rotateY(-34deg)">{front}{side}{top}</div></div>'
    kraft = f'<div style="width:300px;height:220px;background:#c9a67a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;border-radius:4px">{box(sym(PAL["charcoal"]),84)}{box(f("wordmark/quincestone-wordmark-charcoal.svg"),150,21)}<span style="font-size:11px;letter-spacing:.16em;color:{PAL["charcoal"]}">ONE-COLOUR FLEXO</span></div>'
    tag = f'<div style="width:120px;height:200px;background:{PAL["forest"]};border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:22px 0"><div style="width:14px;height:14px;border-radius:50%;background:{PAL["mineral"]}"></div>{box(sym(PAL["chalk"]),56)}{box(f("wordmark/quincestone-wordmark-chalk.svg"),86,12)}</div>'
    wall = f'''<div style="height:360px;background:linear-gradient(180deg,#1d2723,#141b18);border-radius:10px;display:flex;align-items:center;justify-content:center;gap:40px;position:relative;overflow:hidden">{box(sym(PAL['chalk'],PAL['quince']),120,120,"filter:drop-shadow(0 10px 14px rgba(0,0,0,.45))")}{box(f("wordmark/quincestone-wordmark-chalk.svg"),330,46,"filter:drop-shadow(0 6px 10px rgba(0,0,0,.4))")}<div style="position:absolute;bottom:0;left:0;right:0;height:70px;background:#0f1412"></div></div>'''
    blade = f'<div style="display:flex;align-items:center"><div style="width:16px;height:240px;background:#2b3430"></div><div style="width:200px;height:200px;background:{PAL["forest"]};display:flex;align-items:center;justify-content:center;border-radius:4px">{box(sym(PAL["chalk"]),110)}</div></div>'
    card_f = f'<div style="width:350px;height:200px;background:{PAL["forest"]};border-radius:6px;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 24px rgba(0,0,0,.14)">{box(sym(PAL["chalk"]),74)}</div>'
    card_b = f'''<div style="width:350px;height:200px;background:{PAL['chalk']};border-radius:6px;padding:26px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 10px 24px rgba(0,0,0,.12)">{box(hl,150,26,"justify-content:flex-start")}<div style="font-size:12px;line-height:1.55"><b>Full Name</b><br><span style="color:#56625c">Role title</span><br>name@example.com · quincestone.com</div></div>'''
    letter = f'''<div style="width:300px;height:424px;background:#fff;padding:30px;box-shadow:0 10px 24px rgba(0,0,0,.12);position:relative">{box(hl,130,22,"justify-content:flex-start")}<div style="margin-top:46px">{''.join(f'<div style="height:6px;background:#eceee9;border-radius:2px;margin-bottom:10px;width:{w}%"></div>' for w in (40,0,92,96,88,94,70,0,90,84,60))}</div><div style="position:absolute;bottom:24px;left:30px;right:30px;border-top:1px solid #e3e7e2;padding-top:10px;font-size:9px;color:#6b746f">Quincestone · quincestone.com · name@example.com</div></div>'''
    body = f'''<div class="grid" style="grid-template-columns:1.1fr 1fr"><div class="card" style="background:#eef1ec;display:flex;gap:40px;align-items:center;justify-content:center;height:470px">{pack}<div style="display:flex;flex-direction:column;gap:24px;align-items:center">{kraft}{tag}</div></div>
<div class="grid">{wall}<div class="card" style="background:#d9ddd7;display:flex;align-items:center;justify-content:center;height:94px"><span class="note">Signage: dimensional Chalk letters with Quince cornerstone on Charcoal; blade sign below</span></div></div></div>
<div class="grid" style="grid-template-columns:auto auto auto 1fr;margin-top:16px;align-items:center"><div class="card" style="background:#e9ece7;height:470px;display:flex;align-items:center">{blade}</div><div class="card" style="background:#e9ece7;display:flex;flex-direction:column;gap:22px;height:470px;justify-content:center">{card_f}{card_b}</div><div class="card" style="background:#e9ece7;height:470px;display:flex;align-items:center">{letter}</div>
<div class="card" style="height:470px"><h3>Production notes</h3><p class="note">One-colour flexo on kraft uses Charcoal only; the cut must stay at least 0.8 mm wide, so use the micro symbol below 8 mm. Emboss and deboss use the solid silhouette. Dimensional signage keeps the cut as a real gap, not a printed line. Names and roles on stationery are placeholders.</p></div></div>'''
    page("10-physical", "10 / Physical applications", "Packaging, signage and stationery.", "The symbol is a single flat shape, so it survives one-colour print, embossing, laser cutting and dimensional fabrication without adaptation.", body)


# ------------------------------------------------------------------ 11 misuse
def board_misuse():
    s = sym(PAL["forest"])
    hl = lock("horizontal", PAL["charcoal"], PAL["forest"])
    d_full = to_d(FULL)
    solid = to_d(D(mark.outer(), circle(500, 500, mark.r)))
    vb = 'viewBox="100 100 800 800"'
    items = [
        ("Do not stretch or squash", box(s, 150, 100, "transform:scaleX(1.5)")),
        ("Do not rotate", box(s, 110, 110, "transform:rotate(-30deg)")),
        ("Do not recolour outside the palette", box(sym("#6C4CF1", "#FF4D8D"), 110)),
        ("No gradients, shadows or bevels", f'<svg {vb} width="110" height="110"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#83CBB2"/><stop offset="1" stop-color="#10231D"/></linearGradient><filter id="sh"><feDropShadow dx="20" dy="30" stdDeviation="20" flood-opacity=".5"/></filter></defs><path fill="url(#g)" filter="url(#sh)" d="{d_full}"/></svg>'),
        ("Do not outline the symbol", f'<svg {vb} width="110" height="110"><path fill="none" stroke="{PAL["forest"]}" stroke-width="24" d="{d_full}"/></svg>'),
        ("Keep the cut at 32 px and up", f'<svg {vb} width="110" height="110"><path fill="{PAL["forest"]}" d="{solid}"/></svg>'),
        ("Do not enclose it in another shape", f'<div style="width:120px;height:120px;border-radius:50%;border:6px solid {PAL["forest"]};display:flex;align-items:center;justify-content:center">{box(s,64)}</div>'),
        ("Do not rearrange the lockup", f'<div style="display:flex;align-items:center;gap:10px">{box(f("wordmark/quincestone-wordmark-charcoal.svg"),150,21)}{box(s,30)}</div>'),
        ("Do not place on low-contrast colour", f'<div style="width:150px;height:110px;background:{PAL["deep-forest"]};display:flex;align-items:center;justify-content:center">{box(sym(PAL["forest"]),74)}</div>'),
        ("Do not retype the wordmark", '<span style="font:700 30px Georgia,serif;letter-spacing:.06em">Quincestone</span>'),
        ("Do not crowd the clear space", f'<div style="position:relative;width:200px;height:90px;display:flex;align-items:center;justify-content:center">{box(hl,180,30)}<div style="position:absolute;left:12px;right:12px;top:30px;height:4px;background:#c94d3f;opacity:.0"></div><span style="position:absolute;top:22px;left:20px;font:600 13px Inter;color:#18221E;background:#eee;padding:2px 4px">NEW</span></div>'),
        ("Do not create product sub-symbols", f'<div style="display:flex;gap:8px">{box(sym("#146B5A"),54)}{box(sym("#D9AA47"),54)}{box(sym("#83CBB2"),54)}</div>'),
    ]
    cells = "".join(f'<div class="card" style="text-align:center"><div style="height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden">{v}</div><div style="display:flex;gap:8px;align-items:center;justify-content:center;margin-top:8px"><span style="width:18px;height:18px;border-radius:50%;background:#c94d3f;color:#fff;font-size:12px;line-height:18px;font-weight:700">×</span><span style="font-size:13px">{t}</span></div></div>' for t, v in items)
    body = f'<div class="grid" style="grid-template-columns:repeat(4,1fr)">{cells}</div>'
    page("11-misuse", "11 / Incorrect usage", "Protect the cut, the geometry and the palette.", "These are the failure modes most likely in day-to-day use.", body)


if __name__ == "__main__":
    which = sys.argv[1:]
    fns = {"audit": board_audit, "concepts": board_concepts, "shortlist": board_shortlist, "master": board_master, "construction": board_construction,
           "icons": board_icons, "home": board_homescreen, "ecosystem": board_ecosystem, "digital": board_digital, "physical": board_physical, "misuse": board_misuse}
    for k, fn in fns.items():
        if not which or k in which:
            fn()
            print("board", k)
