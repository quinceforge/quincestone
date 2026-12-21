"""Build the Quincestone identity proposal asset family.

Outputs to ./dist (SVG masters, production SVGs, PNG/ICO exports).
Run: python3 build.py   (requires skia-pathops, fonttools, pillow, node + @resvg/resvg-js)
"""
import json, math, os, subprocess
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image

from geo import *
import mark
from letters import compose

PAL = {
    "forest": "#146B5A", "charcoal": "#18221E", "chalk": "#F5F2E9", "white": "#FFFFFF",
    "mineral": "#DFE8E1", "deep-forest": "#10231D", "quince": "#D9AA47", "mint": "#83CBB2", "black": "#000000",
}
DIST = "dist"
INTER = os.environ.get("INTER_FONT_PATTERN", "fonts/Inter-{}.ttf")  # Inter static TTFs (OFL)
jobs = []  # rasterization jobs


def w(path, text):
    full = os.path.join(DIST, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w").write(text)
    return full


def png(svg_rel, png_rel, size):
    jobs.append({"in": os.path.join(DIST, svg_rel), "out": os.path.join(DIST, png_rel), "size": size})


def title(t):
    return f"<title>{t}</title>"


# ---------------------------------------------------------------- geometry
MAIN, TIP = mark.cornerstone()
MMAIN, MTIP = mark.micro()
FULL = U(MAIN, TIP)
MFULL = U(MMAIN, MTIP)
SYM_VB = (100, 100, 800, 800)          # tight artboard: the silhouette's exact square
OPT = (-10, -10)                        # optical offset toward upper-left inside containers

WM, WM_W, WM_H = compose("Quincestone")  # y-down, top at 0
WM_CAP_TOP = 12                           # letters.compose flips at y = H + OV + 2 = 712
WM_BASE = 712                             # baseline, wordmark units
WM_XTOP = WM_BASE - 500


def d_of(p):
    return to_d(p)


# ---------------------------------------------------------------- outlined Inter for product descriptors
_fonts = {}


def inter_path(text, weight="Regular", size=1000, tracking=0):
    """Outline text in Inter (OFL) -> (svg path d, advance width) at font-size `size`, baseline y=0."""
    if weight not in _fonts:
        _fonts[weight] = TTFont(INTER.format(weight))
    f = _fonts[weight]
    gs = f.getGlyphSet()
    cmap = f.getBestCmap()
    upm = f["head"].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs)
    x = 0
    for ch in text:
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x, 0))
        gs[g].draw(tp)
        x += f["hmtx"][g][0] * s + tracking
    return pen.getCommands(), x - tracking


def inter_cap(weight="Regular"):
    f = _fonts.get(weight) or TTFont(INTER.format(weight))
    return f["OS/2"].sCapHeight / f["head"].unitsPerEm


# ---------------------------------------------------------------- symbol
def symbol_svg(fg, accent=None, micro=False, label="Quincestone symbol"):
    m, t = (MMAIN, MTIP) if micro else (MAIN, TIP)
    x, y, ww, hh = SYM_VB
    body = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {ww} {hh}" role="img">{title(label)}'
    if accent and accent != fg:
        body += f'<path fill="{fg}" d="{d_of(m)}"/><path fill="{accent}" d="{d_of(t)}"/>'
    else:
        body += f'<path fill="{fg}" d="{d_of(U(m, t))}"/>'
    return body + "</svg>"


SYMBOL_VARIANTS = {
    "forest": ("forest", None), "charcoal": ("charcoal", None), "chalk": ("chalk", None),
    "white": ("white", None), "black": ("black", None), "forest-quince": ("forest", "quince"),
    "chalk-quince": ("chalk", "quince"),
}


def build_symbols():
    for name, (fg, ac) in SYMBOL_VARIANTS.items():
        w(f"symbol/quincestone-symbol-{name}.svg", symbol_svg(PAL[fg], PAL[ac] if ac else None))
        w(f"symbol/quincestone-symbol-micro-{name}.svg", symbol_svg(PAL[fg], PAL[ac] if ac else None, micro=True, label="Quincestone symbol (micro)"))
        for s in (256, 512, 1024):
            png(f"symbol/quincestone-symbol-{name}.svg", f"png/symbol/quincestone-symbol-{name}-{s}.png", s)
    # editable master: separate named layers + construction guides (hidden)
    guides = construction_guides(stroke_w=2)
    w("master/quincestone-symbol-master.svg",
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">{title("Quincestone symbol master: Cornerstone Q, 1000-unit artboard, u=20")}'
      f'<g id="construction" display="none" fill="none" stroke="#83CBB2">{guides}</g>'
      f'<g id="symbol"><path id="ring" fill="{PAL["forest"]}" d="{d_of(MAIN)}"/><path id="cornerstone" fill="{PAL["forest"]}" d="{d_of(TIP)}"/></g></svg>')


def construction_guides(stroke_w=2, dims=False):
    C, R, r, u = 500, mark.R, mark.r, mark.u
    g = "".join(f'<line x1="{100 + i * u}" y1="100" x2="{100 + i * u}" y2="900" stroke-width="{stroke_w * .35}" opacity=".45"/>'
                f'<line x1="100" y1="{100 + i * u}" x2="900" y2="{100 + i * u}" stroke-width="{stroke_w * .35}" opacity=".45"/>' for i in range(41))
    g += f'<circle cx="{C}" cy="{C}" r="{R}" stroke-width="{stroke_w}"/><circle cx="{C}" cy="{C}" r="{r}" stroke-width="{stroke_w}"/>'
    g += f'<rect x="100" y="100" width="800" height="800" stroke-width="{stroke_w}"/>'
    g += f'<line x1="100" y1="100" x2="900" y2="900" stroke-width="{stroke_w}" stroke-dasharray="{stroke_w * 6} {stroke_w * 4}"/>'
    s_tip = 2 * (C + R) - mark.TIP_LEG
    s_body = s_tip - mark.GAP * math.sqrt(2)
    for s in (s_tip, s_body):
        g += f'<line x1="{s - 960}" y1="960" x2="960" y2="{s - 960}" stroke-width="{stroke_w}"/>'
    g += f'<line x1="{C}" y1="40" x2="{C}" y2="960" stroke-width="{stroke_w * .8}"/><line x1="40" y1="{C}" x2="960" y2="{C}" stroke-width="{stroke_w * .8}"/>'
    return g


# ---------------------------------------------------------------- wordmark & lockups
def wordmark_svg(fg, label="Quincestone"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WM_W:.0f} {WM_H:.0f}" role="img">{title(label)}'
            f'<path fill="{fg}" d="{d_of(WM)}"/></svg>')


def lockup_geometry(kind="horizontal", descriptor=None):
    """Return (elements as list of (path_d, role), width, height) in lockup units.

    Horizontal: symbol height = 1.3 x wordmark cap height, gap = ring weight (10u).
    Stacked:    symbol height = 2.2 x cap height, gap = 10u.
    """
    els = []
    sym_d = d_of(FULL)
    cap = 700.0
    if kind == "horizontal":
        sym_h = 800.0
        k = sym_h / (1.3 * cap)                 # wordmark scale in symbol units
        gap = 10 * mark.u                       # 10u = ring weight
        # symbol occupies 0..800 (tight artboard shifted to origin)
        els.append(("sym", f'<path d="{sym_d}" transform="translate(-100 -100)"/>'))
        cap_mid = sym_h / 2 + 8                 # optically centre the cap height on the ring, not the keel
        wm_x = sym_h + gap
        wm_y = cap_mid - (WM_CAP_TOP + cap / 2) * k
        els.append(("wm", f'<path d="{d_of(WM)}" transform="translate({wm_x:.2f} {wm_y:.2f}) scale({k:.5f})"/>'))
        width = wm_x + WM_W * k
        height = sym_h
        if descriptor:
            dsize = (0.82 * 500 * k) / inter_cap("Regular")   # descriptor caps = 82% of wordmark x-height
            dd, dw = inter_path(descriptor, "Regular", dsize, tracking=-dsize * 0.01)
            dx = width + 0.5 * cap * k
            base = wm_y + WM_BASE * k
            els.append(("desc", f'<path d="{dd}" transform="translate({dx:.2f} {base:.2f})"/>'))
            width = dx + dw
        return els, width, height
    # stacked
    cap_px = 360.0
    k = cap_px / cap
    sym_h = 2.2 * cap_px
    s = sym_h / 800
    wm_w = WM_W * k
    gap = 10 * mark.u * s * 1.4
    if descriptor:
        dsize = (0.82 * 500 * k) / inter_cap("Regular")
        dd, dw = inter_path(descriptor, "Regular", dsize, tracking=-dsize * 0.01)
    else:
        dw = 0
    width = max(wm_w, sym_h, dw)
    sx = (width - sym_h) / 2
    els.append(("sym", f'<path d="{sym_d}" transform="translate({sx:.2f} 0) scale({s:.5f}) translate(-100 -100)"/>'))
    wm_y = sym_h + gap - WM_CAP_TOP * k
    els.append(("wm", f'<path d="{d_of(WM)}" transform="translate({(width - wm_w) / 2:.2f} {wm_y:.2f}) scale({k:.5f})"/>'))
    height = wm_y + WM_BASE * k + 0
    if descriptor:
        base = height + dsize * 1.25
        els.append(("desc", f'<path d="{dd}" transform="translate({(width - dw) / 2:.2f} {base:.2f})"/>'))
        height = base + dsize * 0.05
    return els, width, height


def lockup_svg(kind, fg, sym_fg=None, descriptor=None, label="Quincestone", pad=0):
    els, wd, ht = lockup_geometry(kind, descriptor)
    sym_fg = sym_fg or fg
    out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad:.0f} {-pad:.0f} {wd + 2 * pad:.0f} {ht + 2 * pad:.0f}" role="img">{title(label)}'
    for role, e in els:
        out += f'<g fill="{sym_fg if role == "sym" else fg}">{e}</g>'
    return out + "</svg>", wd, ht


PRODUCTS = ["Shop", "Account", "Business OS", "Deals", "Admin", "Core", "Edge"]
LOCKUP_THEMES = {
    "light": ("charcoal", "forest"),   # wordmark Charcoal, symbol Forest (on Chalk/White)
    "dark": ("chalk", "chalk"),        # on Charcoal / Deep Forest
    "black": ("black", "black"),
    "white": ("white", "white"),
    "forest": ("forest", "forest"),
}


def build_wordmarks_and_lockups():
    for name in ("charcoal", "forest", "chalk", "black", "white"):
        w(f"wordmark/quincestone-wordmark-{name}.svg", wordmark_svg(PAL[name]))
    for kind in ("horizontal", "stacked"):
        for theme, (fg, sym) in LOCKUP_THEMES.items():
            svg, wd, ht = lockup_svg(kind, PAL[fg], PAL[sym])
            rel = f"lockup/quincestone-lockup-{kind}-{theme}.svg"
            w(rel, svg)
            png(rel, f"png/lockup/quincestone-lockup-{kind}-{theme}-1200.png", 1200 if kind == "horizontal" else 800)
    for prod in PRODUCTS:
        slug = prod.lower().replace(" ", "-")
        for theme in ("light", "dark"):
            fg, sym = LOCKUP_THEMES[theme]
            for kind in ("horizontal", "stacked"):
                svg, *_ = lockup_svg(kind, PAL[fg], PAL[sym], descriptor=prod, label=f"Quincestone {prod}")
                w(f"products/quincestone-{slug}-{kind}-{theme}.svg", svg)


# ---------------------------------------------------------------- app icons
def far_point(scale, off):
    # the keel corner is the farthest point from the symbol centre
    cx = cy = 500
    kx, ky = 900 - mark.KEEL_R * (1 - 1 / math.sqrt(2)), 900 - mark.KEEL_R * (1 - 1 / math.sqrt(2))
    return math.hypot((kx - cx) * scale + off[0], (ky - cy) * scale + off[1])


def icon_svg(size, bg, fg, accent=None, symbol_frac=0.56, micro=False, container=None, safe_radius=None, label="Quincestone"):
    """Square icon. symbol_frac: symbol width / canvas. container: None (full bleed), 'squircle', 'circle'."""
    m, t = (MMAIN, MTIP) if micro else (MAIN, TIP)
    s = symbol_frac * size / 800
    if safe_radius:  # shrink until the keel corner sits inside the platform safe zone
        while far_point(s, (OPT[0] * s, OPT[1] * s)) > safe_radius * size:
            s *= 0.99
    ox = size / 2 - 500 * s + OPT[0] * s
    oy = size / 2 - 500 * s + OPT[1] * s
    out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img">{title(label)}'
    if bg:
        if container == "squircle":
            out += f'<path fill="{bg}" d="{d_of(squircle(size / 2, size / 2, size * 0.8125, 5))}"/>'
        elif container == "circle":
            out += f'<circle cx="{size / 2}" cy="{size / 2}" r="{size / 2}" fill="{bg}"/>'
        else:
            out += f'<rect width="{size}" height="{size}" fill="{bg}"/>'
    sc = s * (0.8125 if container == "squircle" else 1)
    if container == "squircle":
        ox = size / 2 - 500 * sc + OPT[0] * sc
        oy = size / 2 - 500 * sc + OPT[1] * sc
    tr = f'transform="translate({ox:.3f} {oy:.3f}) scale({sc:.6f})"'
    if accent and accent != fg:
        out += f'<g {tr}><path fill="{fg}" d="{d_of(m)}"/><path fill="{accent}" d="{d_of(t)}"/></g>'
    else:
        out += f'<path {tr} fill="{fg}" d="{d_of(U(m, t))}"/>'
    return out + "</svg>"


ICON_THEMES = {
    "forest": ("forest", "chalk", None),            # primary
    "forest-quince": ("forest", "chalk", "quince"),  # expressive alternative
    "charcoal": ("charcoal", "chalk", None),
    "deep-forest": ("deep-forest", "chalk", "quince"),
    "chalk": ("chalk", "forest", None),
    "mono-black": ("black", "white", None),
    "mono-white": ("white", "black", None),
}


def build_app_icons():
    # iOS / iPadOS / macOS App Store master: full-bleed square, the OS applies its mask
    for name, (bg, fg, ac) in ICON_THEMES.items():
        rel = f"app-icon/ios/quincestone-app-icon-{name}-1024.svg"
        w(rel, icon_svg(1024, PAL[bg], PAL[fg], PAL[ac] if ac else None, 0.56))
        png(rel, f"app-icon/ios/quincestone-app-icon-{name}-1024.png", 1024)
    # iOS 18 dark & tinted appearances: transparent background, light glyph
    w("app-icon/ios/quincestone-app-icon-dark-1024.svg", icon_svg(1024, None, PAL["chalk"], PAL["quince"], 0.56))
    w("app-icon/ios/quincestone-app-icon-tinted-1024.svg", icon_svg(1024, PAL["black"], "#FFFFFF", None, 0.56))
    png("app-icon/ios/quincestone-app-icon-dark-1024.svg", "app-icon/ios/quincestone-app-icon-dark-1024.png", 1024)
    png("app-icon/ios/quincestone-app-icon-tinted-1024.svg", "app-icon/ios/quincestone-app-icon-tinted-1024.png", 1024)
    # Android adaptive (108dp canvas, 66dp safe circle) + themed monochrome
    fg_rel = "app-icon/android/ic_launcher_foreground.svg"
    w(fg_rel, icon_svg(432, None, PAL["chalk"], None, 0.6, safe_radius=0.295))
    w("app-icon/android/ic_launcher_background.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432"><rect width="432" height="432" fill="{PAL["forest"]}"/></svg>')
    w("app-icon/android/ic_launcher_monochrome.svg", icon_svg(432, None, "#000000", None, 0.6, safe_radius=0.295))
    png(fg_rel, "app-icon/android/ic_launcher_foreground-432.png", 432)
    png("app-icon/android/ic_launcher_background.svg", "app-icon/android/ic_launcher_background-432.png", 432)
    png("app-icon/android/ic_launcher_monochrome.svg", "app-icon/android/ic_launcher_monochrome-432.png", 432)
    w("app-icon/android/ic_launcher_round.svg", icon_svg(512, PAL["forest"], PAL["chalk"], None, 0.6, container="circle", safe_radius=0.36))
    for dpi, s in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
        png("app-icon/android/ic_launcher_round.svg", f"app-icon/android/mipmap-{dpi}/ic_launcher_round.png", s)
    w("app-icon/android/play-store-512.svg", icon_svg(512, PAL["forest"], PAL["chalk"], None, 0.56))
    png("app-icon/android/play-store-512.svg", "app-icon/android/play-store-512.png", 512)
    # PWA: maskable (40% safe radius) and "any"
    w("app-icon/pwa/maskable.svg", icon_svg(512, PAL["forest"], PAL["chalk"], None, 0.6, safe_radius=0.38))
    w("app-icon/pwa/any.svg", icon_svg(512, PAL["forest"], PAL["chalk"], None, 0.6, container="squircle"))
    for s in (192, 512):
        png("app-icon/pwa/maskable.svg", f"app-icon/pwa/maskable-{s}.png", s)
        png("app-icon/pwa/any.svg", f"app-icon/pwa/any-{s}.png", s)
    w("app-icon/pwa/manifest.icons.json", json.dumps([
        {"src": "/brand/app-icon/pwa/any-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "/brand/app-icon/pwa/any-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "/brand/app-icon/pwa/maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable"},
        {"src": "/brand/app-icon/pwa/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ], indent=2) + "\n")
    # Desktop (macOS-style squircle with margin; Windows/Linux use the same set)
    w("app-icon/desktop/quincestone-desktop.svg", icon_svg(1024, PAL["forest"], PAL["chalk"], None, 0.56, container="squircle"))
    small = icon_svg(1024, None, PAL["chalk"], None, 0.68, micro=True).replace('role="img"><title>Quincestone</title>', f'role="img"><title>Quincestone</title><rect width="1024" height="1024" rx="200" fill="{PAL["forest"]}"/>')
    w("app-icon/desktop/quincestone-desktop-micro.svg", small)
    for s in (16, 24, 32, 48, 64, 128, 256, 512, 1024):
        src = "app-icon/desktop/quincestone-desktop-micro.svg" if s <= 32 else "app-icon/desktop/quincestone-desktop.svg"
        png(src, f"app-icon/desktop/quincestone-desktop-{s}.png", s)


def build_favicons():
    m = d_of(MFULL)
    x, y, ww, hh = SYM_VB
    pad = 30
    w("favicon/favicon.svg",
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x - pad} {y - pad} {ww + 2 * pad} {hh + 2 * pad}">{title("Quincestone")}'
      f'<style>path{{fill:{PAL["forest"]}}}@media (prefers-color-scheme:dark){{path{{fill:{PAL["mint"]}}}}}</style><path d="{m}"/></svg>')
    w("favicon/favicon-micro-forest.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x - pad} {y - pad} {ww + 2 * pad} {hh + 2 * pad}"><path fill="{PAL["forest"]}" d="{m}"/></svg>')
    w("favicon/favicon-master-forest.svg", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x - pad} {y - pad} {ww + 2 * pad} {hh + 2 * pad}"><path fill="{PAL["forest"]}" d="{d_of(FULL)}"/></svg>')
    for s in (16, 24):
        png("favicon/favicon-micro-forest.svg", f"favicon/favicon-{s}.png", s)
    for s in (32, 48, 64):
        png("favicon/favicon-master-forest.svg", f"favicon/favicon-{s}.png", s)
    w("favicon/apple-touch-icon.svg", icon_svg(180, PAL["forest"], PAL["chalk"], None, 0.56))
    png("favicon/apple-touch-icon.svg", "favicon/apple-touch-icon.png", 180)


def build_social():
    w("social/quincestone-avatar-forest.svg", icon_svg(800, PAL["forest"], PAL["chalk"], None, 0.5, safe_radius=0.36))
    w("social/quincestone-avatar-charcoal.svg", icon_svg(800, PAL["charcoal"], PAL["chalk"], PAL["quince"], 0.5, safe_radius=0.36))
    w("social/quincestone-avatar-chalk.svg", icon_svg(800, PAL["chalk"], PAL["forest"], None, 0.5, safe_radius=0.36))
    for n in ("forest", "charcoal", "chalk"):
        png(f"social/quincestone-avatar-{n}.svg", f"social/quincestone-avatar-{n}-800.png", 800)
        png(f"social/quincestone-avatar-{n}.svg", f"social/quincestone-avatar-{n}-400.png", 400)
    els, wd, ht = lockup_geometry("horizontal")
    k = 520 / wd
    g = "".join(f'<g fill="{PAL["chalk"]}">{e}</g>' for _, e in els)
    tag, tw = inter_path("Intent into outcomes.", "Regular", 30)
    w("social/quincestone-og-1200x630.svg",
      f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">{title("Quincestone")}<rect width="1200" height="630" fill="{PAL["forest"]}"/>'
      f'<g transform="translate(96 {315 - ht * k / 2 - 30:.1f}) scale({k:.5f})">{g}</g>'
      f'<path fill="{PAL["mint"]}" d="{tag}" transform="translate(96 {315 + ht * k / 2 + 46:.1f})"/></svg>')
    png("social/quincestone-og-1200x630.svg", "social/quincestone-og-1200x630.png", 1200)


def rasterize():
    subprocess.run(["node", "render.mjs", "--batch", "/dev/stdin"], input=json.dumps(jobs).encode(), check=True)
    jobs.clear()
    ims = [Image.open(os.path.join(DIST, f"favicon/favicon-{s}.png")).convert("RGBA") for s in (16, 32, 48)]
    ims[2].save(os.path.join(DIST, "favicon/favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)], append_images=ims[:2])


if __name__ == "__main__":
    build_symbols()
    build_wordmarks_and_lockups()
    build_app_icons()
    build_favicons()
    build_social()
    rasterize()
    print("built", sum(len(f) for _, _, f in os.walk(DIST)), "files")
