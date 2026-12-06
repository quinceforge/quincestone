"""Quincestone Global Design System: token source of truth.

Generates, from one Python definition:
  engineering/packages/config/src/quincestone.tokens.json  W3C Design Tokens (DTCG) format
  engineering/packages/config/src/tokens.css               CSS custom properties (QVS 4 values, QVS 3 names kept)
  engineering/packages/config/src/tokens.ts                typed constants for TS consumers
  verification/contrast.{json,md}                          WCAG 2.2 contrast evidence for every semantic pairing
  verification/legacy-coverage.md                          every --qs-* name referenced by apps today still resolves
Run from anywhere: python3 docs/design-system/source/tokens.py
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DS = os.path.dirname(HERE)
REPO = os.environ.get("QUINCESTONE_REPO", os.path.abspath(os.path.join(DS, "..", "..")))
TOKENS_DIR = os.path.join(DS, "engineering/packages/config/src")
VERIFY_DIR = os.path.join(DS, "verification")

# --------------------------------------------------------------------------- primitives
BRAND = {
    "forest": "#146B5A", "charcoal": "#18221E", "chalk": "#F5F2E9", "white": "#FFFFFF",
    "mineral": "#DFE8E1", "deep-forest": "#10231D", "quince": "#D9AA47", "mint": "#83CBB2",
}
FOREST = {"50": "#EFF6F3", "100": "#DCEBE5", "200": "#B9D8CC", "300": "#83CBB2", "400": "#4FA68D",
          "500": "#24846D", "600": "#146B5A", "700": "#105747", "800": "#0D4438", "900": "#0B3129", "950": "#10231D"}
STONE = {"0": "#FFFFFF", "25": "#FBFAF6", "50": "#F5F2E9", "100": "#ECE9DF", "150": "#E2DFD5", "200": "#D3D0C6",
         "300": "#B5B3AA", "400": "#8D8C85", "500": "#6B6B65", "600": "#54554F", "700": "#3D403C",
         "800": "#2A2F2C", "850": "#1F2723", "900": "#18221E", "925": "#141C18", "950": "#0E1512"}
QUINCE = {"100": "#F8EDD3", "300": "#E9C97E", "500": "#D9AA47", "700": "#8A6418", "900": "#4D370B"}
SUCCESS = {"50": "#EAF4EA", "600": "#2C7038", "300": "#8FCF98", "950": "#14261A"}
WARNING = {"50": "#FBF0DE", "600": "#94500A", "300": "#F0B766", "950": "#2B1F0E"}
DANGER = {"50": "#FBEAE8", "600": "#B3261E", "300": "#F2958C", "950": "#2E1513"}
INFO = {"50": "#E9EFF9", "600": "#2457A6", "300": "#A0BEF0", "950": "#141E31"}
DATA = ["#146B5A", "#4C6FB0", "#C9963A", "#B4614A", "#6FA8C9", "#7A5A8C", "#83CBB2", "#6B6B65"]
DATA_DARK = ["#83CBB2", "#8FAEE6", "#E2B65E", "#E0927C", "#93C6E0", "#B697C8", "#4FA68D", "#B5B3AA"]

P = lambda ramp, k, name: f"{{color.{name}.{k}}}"

# --------------------------------------------------------------------------- semantic themes
# Each value is either a hex or a reference "ramp.step".
LIGHT = {
    "bg-canvas": "stone.25", "bg-surface": "stone.0", "bg-subtle": "stone.50", "bg-sunken": "stone.100",
    "bg-raised": "stone.0", "bg-elevated": "stone.0", "bg-inverse": "stone.900", "bg-brand": "forest.600",
    "bg-brand-subtle": "forest.50", "bg-selected": "forest.50", "bg-hover": "#14221E0A", "bg-pressed": "#14221E14",
    "text-primary": "stone.900", "text-secondary": "stone.600", "text-tertiary": "stone.500", "text-disabled": "stone.400",
    "text-inverse": "stone.50", "text-brand": "forest.600", "text-link": "forest.700", "text-on-brand": "stone.0",
    "text-accent": "forest.600",
    "border-subtle": "stone.150", "border-default": "stone.200", "border-strong": "stone.400", "border-control": "stone.400",
    "border-inverse": "stone.700", "border-brand": "forest.600",
    "accent": "forest.600", "accent-hover": "forest.700", "accent-active": "forest.800", "accent-subtle": "forest.50",
    "accent-text": "forest.600",
    "action-primary": "forest.600", "action-primary-hover": "forest.700", "action-primary-active": "forest.800",
    "action-primary-text": "stone.0", "action-secondary": "#00000000", "action-secondary-hover": "#14221E0A",
    "action-secondary-text": "stone.900", "action-disabled": "stone.150", "action-disabled-text": "stone.400",
    "surface-interactive": "forest.50",
    "focus-color": "forest.600",
    "symbol": "forest.600", "symbol-accent": "forest.600", "wordmark": "stone.900",
    "success": "success.600", "success-text": "success.600", "success-bg": "success.50",
    "warning": "warning.600", "warning-text": "warning.600", "warning-bg": "warning.50",
    "error": "danger.600", "error-text": "danger.600", "error-bg": "danger.50",
    "info": "info.600", "info-text": "info.600", "info-bg": "info.50",
    "highlight": "quince.100", "highlight-text": "quince.900",
    "inverse-link": "forest.300", "inverse-success": "forest.300", "inverse-error": "danger.300",
}
DARK = {
    "bg-canvas": "stone.950", "bg-surface": "stone.925", "bg-subtle": "stone.925", "bg-sunken": "#0A100D",
    "bg-raised": "stone.850", "bg-elevated": "stone.850", "bg-inverse": "stone.50", "bg-brand": "forest.300",
    "bg-brand-subtle": "#83CBB21A", "bg-selected": "#83CBB21F", "bg-hover": "#F5F2E90D", "bg-pressed": "#F5F2E917",
    "text-primary": "#F2F0E8", "text-secondary": "#B9BCB3", "text-tertiary": "#90958D", "text-disabled": "#5E655F",
    "text-inverse": "stone.900", "text-brand": "forest.300", "text-link": "#9DD8C3", "text-on-brand": "forest.950",
    "text-accent": "forest.300",
    "border-subtle": "#222B26", "border-default": "#2E3833", "border-strong": "#66716B", "border-control": "#6E7872",
    "border-inverse": "stone.200", "border-brand": "forest.300",
    "accent": "forest.300", "accent-hover": "#9DD8C3", "accent-active": "#6BB89D", "accent-subtle": "#83CBB21A",
    "accent-text": "forest.300",
    "action-primary": "forest.300", "action-primary-hover": "#9DD8C3", "action-primary-active": "#6BB89D",
    "action-primary-text": "forest.950", "action-secondary": "#00000000", "action-secondary-hover": "#F5F2E90D",
    "action-secondary-text": "#F2F0E8", "action-disabled": "#222B26", "action-disabled-text": "#5E655F",
    "surface-interactive": "#83CBB21F",
    "focus-color": "forest.300",
    "symbol": "stone.50", "symbol-accent": "quince.500", "wordmark": "stone.50",
    "success": "success.300", "success-text": "success.300", "success-bg": "success.950",
    "warning": "warning.300", "warning-text": "warning.300", "warning-bg": "warning.950",
    "error": "danger.300", "error-text": "danger.300", "error-bg": "danger.950",
    "info": "info.300", "info-text": "info.300", "info-bg": "info.950",
    "highlight": "#D9AA4729", "highlight-text": "quince.300",
    "inverse-link": "forest.700", "inverse-success": "forest.600", "inverse-error": "danger.600",
}
RAMPS = {"forest": FOREST, "stone": STONE, "quince": QUINCE, "success": SUCCESS, "warning": WARNING, "danger": DANGER, "info": INFO}


def resolve(v):
    if v.startswith("#"):
        return v
    r, k = v.split(".")
    return RAMPS[r][k]


# --------------------------------------------------------------------------- non-colour scales
FONT = {
    "sans": '"Inter Variable", Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif',
    "mono": '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
}
# Responsive type scale. Restrained ceiling: the largest headline is 56 px.
TYPE = {
    #  name          size (min, max) in px     lh     tracking   weight
    "display":    ((40, 56), 1.04, "-0.028em", 500),
    "h1":         ((32, 40), 1.1, "-0.022em", 500),
    "h2":         ((24, 30), 1.17, "-0.017em", 500),
    "h3":         ((20, 22), 1.27, "-0.012em", 600),
    "h4":         ((17, 17), 1.35, "-0.006em", 600),
    "lead":       ((18, 21), 1.45, "-0.011em", 400),
    "body-lg":    ((17, 17), 1.55, "-0.008em", 400),
    "body":       ((16, 16), 1.55, "-0.006em", 400),
    "ui":         ((14, 14), 1.43, "-0.003em", 400),
    "small":      ((13, 13), 1.4, "0em", 400),
    "label":      ((12, 12), 1.33, "0.06em", 600),
    "micro":      ((11, 11), 1.3, "0.01em", 500),
    "data":       ((13, 13), 1.38, "0em", 400),
}
VW_MIN, VW_MAX = 390, 1440


def clamp(lo, hi):
    if lo == hi:
        return f"{lo / 16:g}rem"
    slope = (hi - lo) / (VW_MAX - VW_MIN)
    inter = lo - slope * VW_MIN
    return f"clamp({lo / 16:g}rem, {inter / 16:.4f}rem + {slope * 100:.4f}vw, {hi / 16:g}rem)"


SPACE = {"0": 0, "px": 1, "0-5": 2, "1": 4, "1-5": 6, "2": 8, "2-5": 10, "3": 12, "4": 16, "5": 20, "6": 24, "8": 32, "10": 40,
         "12": 48, "14": 56, "16": 64, "20": 80, "24": 96, "32": 128}
RADIUS = {"none": 0, "xs": 2, "sm": 4, "md": 6, "lg": 10, "pill": 999}
SIZE = {"control-compact": 32, "control-standard": 40, "control-large": 48, "control-hero": 52,
        "icon-sm": 16, "icon-md": 20, "icon-lg": 24, "hit-min": 44, "header": 64, "header-compact": 56,
        "sidebar": 248, "sidebar-collapsed": 64, "row-compact": 36, "row-standard": 44, "row-comfortable": 52}
LAYOUT = {"page-width": "1440px", "content-width": "1240px", "reading-width": "68ch", "form-width": "560px",
          "gutter": "clamp(1rem, 0.4286rem + 2.3443vw, 2.5rem)", "grid-gap": "clamp(1rem, 0.7143rem + 1.1722vw, 1.5rem)",
          "section-gap": "clamp(4rem, 2.8571rem + 4.6886vw, 7rem)", "columns": "4", "columns-md": "8", "columns-lg": "12"}
BREAKPOINTS = {"sm": 480, "md": 768, "lg": 1024, "xl": 1280, "2xl": 1536}
MOTION = {"duration-instant": "0ms", "duration-fast": "120ms", "duration-standard": "200ms", "duration-slow": "320ms",
          "duration-page": "480ms", "ease-standard": "cubic-bezier(0.2, 0, 0, 1)", "ease-enter": "cubic-bezier(0, 0, 0, 1)",
          "ease-exit": "cubic-bezier(0.3, 0, 1, 1)", "distance": "8px"}
ELEVATION = {"none": "none", "overlay": "0 1px 2px rgba(14,21,18,.06), 0 8px 24px rgba(14,21,18,.10)",
             "dialog": "0 2px 4px rgba(14,21,18,.06), 0 24px 64px rgba(14,21,18,.18)"}
Z = {"base": 0, "sticky": 100, "header": 200, "overlay": 300, "dialog": 400, "toast": 500, "tooltip": 600}


# --------------------------------------------------------------------------- legacy QVS 3 compatibility
# Every QVS 3 name that apps reference keeps resolving, so migration is a value swap.
LEGACY = {
    "--qs-bg-elevated": "var(--qs-bg-elevated)",
    "--qs-text-muted": "var(--qs-text-tertiary)",
    "--qs-border-inverse": "var(--qs-border-inverse)",
    "--qs-action-primary-hover": None, "--qs-action-primary-active": None,
    "--qs-focus-width": "2px", "--qs-focus-offset": "2px",
    "--qs-focus-ring": "0 0 0 2px var(--qs-bg-canvas), 0 0 0 4px var(--qs-focus-color)",
    "--qs-carbon": "var(--qs-color-stone-950)", "--qs-carbon-soft": "var(--qs-color-stone-925)",
    "--qs-carbon-raised": "var(--qs-color-stone-850)", "--qs-carbon-elevated": "var(--qs-color-stone-850)",
    "--qs-carbon-border": "#222B26", "--qs-carbon-border-strong": "#5A6560",
    "--qs-dark-canvas": "var(--qs-color-stone-950)", "--qs-dark-surface": "var(--qs-color-stone-925)",
    "--qs-dark-raised": "var(--qs-color-stone-850)", "--qs-dark-elevated": "var(--qs-color-stone-850)",
    "--qs-dark-interactive": "#83CBB21F", "--qs-dark-text-primary": "#F2F0E8", "--qs-dark-text-secondary": "#B9BCB3",
    "--qs-dark-text-tertiary": "#90958D", "--qs-dark-text-muted": "#90958D", "--qs-dark-border-subtle": "#222B26",
    "--qs-dark-border": "#2E3833", "--qs-dark-border-strong": "#5A6560", "--qs-dark-accent": "var(--qs-color-forest-300)",
    "--qs-dark-accent-hover": "#9DD8C3", "--qs-dark-accent-active": "#6BB89D",
    "--qs-light-canvas": "var(--qs-color-stone-25)", "--qs-light-surface": "var(--qs-color-stone-50)",
    "--qs-light-text-primary": "var(--qs-color-stone-900)", "--qs-light-text-muted": "var(--qs-color-stone-600)",
    "--qs-light-border": "var(--qs-color-stone-200)",
    "--qs-success-dark": "var(--qs-color-success-300)", "--qs-warning-dark": "var(--qs-color-warning-300)",
    "--qs-error-dark": "var(--qs-color-danger-300)", "--qs-info-dark": "var(--qs-color-info-300)",
    "--qs-font-serif": "var(--qs-font-sans)", "--qs-font-display": "var(--qs-font-sans)", "--qs-font-body": "var(--qs-font-sans)",
    "--qs-text-display-xl": "var(--qs-text-display)", "--qs-text-sm": "var(--qs-text-ui)",
    "--qs-text-xs": "var(--qs-text-micro)", "--qs-text-md": "var(--qs-text-body)", "--qs-text-lg": "var(--qs-text-body-lg)",
    "--qs-text-xl": "var(--qs-text-h4)",
    "--qs-weight-regular": "400", "--qs-weight-medium": "500", "--qs-weight-semibold": "600",
    "--qs-leading-display": "1.04", "--qs-leading-heading": "1.12", "--qs-leading-lead": "1.45", "--qs-leading-body": "1.55",
    "--qs-leading-dense": "1.3", "--qs-leading-tight": "1.04",
    "--qs-track-display": "-0.028em", "--qs-track-heading": "-0.017em", "--qs-track-body": "-0.006em",
    "--qs-track-label": "0.06em", "--qs-track-tight": "-0.028em",
    "--qs-border-width": "1px", "--qs-max": "var(--qs-page-width)", "--qs-width-content": "var(--qs-content-width)",
    "--qs-width-reading": "var(--qs-reading-width)",
    "--qs-shadow-xs": "0 1px 2px rgba(14,21,18,.06)", "--qs-shadow-sm": "var(--qs-elevation-overlay)",
    "--qs-shadow-md": "var(--qs-elevation-overlay)", "--qs-shadow-lg": "var(--qs-elevation-dialog)",
    "--qs-motion-fast": "var(--qs-motion-duration-fast) var(--qs-motion-ease-standard)",
    "--qs-motion-standard": "var(--qs-motion-duration-standard) var(--qs-motion-ease-standard)",
    "--qs-motion-slow": "var(--qs-motion-duration-slow) var(--qs-motion-ease-standard)",
    "--qs-motion-flow": "var(--qs-motion-duration-page) var(--qs-motion-ease-standard)",
    "--qs-motion-resolve": "var(--qs-motion-duration-slow) var(--qs-motion-ease-standard)",
    "--qs-motion-confirm": "var(--qs-motion-duration-fast) var(--qs-motion-ease-standard)",
    "--qs-motion-reconcile": "var(--qs-motion-duration-standard) var(--qs-motion-ease-standard)",
    "--qs-brand-background": "var(--qs-bg-canvas)", "--qs-brand-surface": "var(--qs-bg-surface)",
    "--qs-brand-surface-elevated": "var(--qs-bg-elevated)", "--qs-brand-text-primary": "var(--qs-text-primary)",
    "--qs-brand-text-secondary": "var(--qs-text-secondary)", "--qs-brand-text-muted": "var(--qs-text-tertiary)",
    "--qs-brand-text-tertiary": "var(--qs-text-tertiary)", "--qs-brand-text-inverse": "var(--qs-text-inverse)",
    "--qs-brand": "var(--qs-accent)", "--qs-brand-hover": "var(--qs-accent-hover)", "--qs-brand-active": "var(--qs-accent-active)",
    "--qs-brand-border": "var(--qs-border-default)", "--qs-brand-border-strong": "var(--qs-border-strong)",
    "--qs-brand-focus": "var(--qs-focus-color)", "--qs-brand-success": "var(--qs-success)", "--qs-brand-warning": "var(--qs-warning)",
    "--qs-brand-error": "var(--qs-error)", "--qs-brand-information": "var(--qs-info)", "--qs-brand-carbon": "var(--qs-carbon)",
    "--qs-brand-carbon-soft": "var(--qs-carbon-soft)", "--qs-brand-carbon-border": "var(--qs-carbon-border)",
    "--qs-ivory": "var(--qs-color-stone-50)", "--qs-teal": "var(--qs-color-forest-600)", "--qs-teal-bright": "var(--qs-color-forest-400)",
    "--qs-graphite": "var(--qs-color-stone-600)", "--qs-stone": "var(--qs-border-default)", "--qs-mist": "var(--qs-bg-subtle)",
    "--qs-amber": "var(--qs-warning)", "--qs-ink": "var(--qs-text-primary)", "--qs-muted": "var(--qs-text-secondary)",
    "--qs-paper": "var(--qs-bg-canvas)", "--qs-line": "var(--qs-border-default)", "--qs-green": "var(--qs-color-forest-800)",
    "--qs-deep": "var(--qs-color-stone-950)", "--qs-border": "var(--qs-border-default)",
    "--qs-interaction-hover": "var(--qs-bg-hover)",
    "--ash": "var(--qs-bg-subtle)", "--mineral": "var(--qs-color-mineral)", "--silver": "var(--qs-color-stone-300)",
    "--graphite": "var(--qs-color-stone-925)", "--midnight": "var(--qs-color-stone-950)", "--green": "var(--qs-color-forest-800)",
    "--line": "var(--qs-border-default)",
}
# QVS 3 ramp names (stone/teal) kept as aliases onto the QVS 4 ramps.
for k in ["0", "25", "50", "100", "150", "200", "300", "400", "500", "600", "700", "800", "900", "950"]:
    LEGACY[f"--qs-stone-{k}"] = f"var(--qs-color-stone-{k})"
LEGACY["--qs-stone-ivory"] = "var(--qs-color-stone-50)"
for k, t in {"25": "50", "50": "50", "100": "100", "200": "200", "300": "300", "400": "400", "500": "500", "600": "600",
             "700": "700", "800": "800", "900": "900"}.items():
    LEGACY[f"--qs-teal-{k}"] = f"var(--qs-color-forest-{t})"


def css_var_for(v):
    if v.startswith("#"):
        return v
    r, k = v.split(".")
    return f"var(--qs-color-{r}-{k})"


def build_css():
    L = ["/* Quincestone Global Design System: QVS 4 tokens (PROPOSAL, generated by tokens.py; do not edit by hand). */",
         "/* Names are compatible with QVS 3 (packages/config/src/brand.css), so migration is a value swap. */", ":root {"]
    L.append("  /* Brand core */")
    for k, v in BRAND.items():
        L.append(f"  --qs-color-{k}: {v};")
    for name, ramp in RAMPS.items():
        L.append(f"  /* {name} ramp */")
        for k, v in ramp.items():
            L.append(f"  --qs-color-{name}-{k}: {v};")
    L.append("  /* Data visualisation (ordered, colour-vision tested) */")
    for i, v in enumerate(DATA, 1):
        L.append(f"  --qs-data-{i}: {v};")
    L.append(f"  --qs-font-sans: {FONT['sans']};")
    L.append(f"  --qs-font-mono: {FONT['mono']};")
    L.append('  --qs-font-features: "cv11", "ss01";            /* single-storey a off, open digits; tuned for UI */')
    L.append('  --qs-font-features-data: "tnum", "zero", "cv11";')
    for n, ((lo, hi), lh, tr, wt) in TYPE.items():
        L.append(f"  --qs-text-{n}: {clamp(lo, hi)}; --qs-leading-{n}: {lh}; --qs-track-{n}: {tr}; --qs-weight-{n}: {wt};")
    for k, v in SPACE.items():
        L.append(f"  --qs-space-{k}: {v}px;")
    for k, v in RADIUS.items():
        L.append(f"  --qs-radius-{k}: {v}px;")
    for k, v in SIZE.items():
        L.append(f"  --qs-size-{k}: {v}px;")
    L.append("  --qs-control-compact: var(--qs-size-control-compact); --qs-control-standard: var(--qs-size-control-standard);")
    L.append("  --qs-control-large: var(--qs-size-control-large); --qs-control-hero: var(--qs-size-control-hero);")
    for k, v in LAYOUT.items():
        L.append(f"  --qs-{k}: {v};")
    L.append("  --qs-corporate-gutter: var(--qs-gutter);")
    for k, v in MOTION.items():
        L.append(f"  --qs-motion-{k}: {v};")
    for k, v in ELEVATION.items():
        L.append(f"  --qs-elevation-{k}: {v};")
    for k, v in Z.items():
        L.append(f"  --qs-z-{k}: {v};")
    L.append("}")

    def theme(sel, t, data, scheme):
        out = [f"{sel} {{", f"  color-scheme: {scheme};"]
        for k, v in t.items():
            out.append(f"  --qs-{k}: {css_var_for(v)};")
        for i, v in enumerate(data, 1):
            out.append(f"  --qs-data-{i}: {v};")
        out.append("}")
        return out

    L += ["", "/* Light is the default theme for every surface. */"]
    L += theme(':root, [data-qs-theme="light"]', LIGHT, DATA, "light")
    L += ["", "/* Dark: explicit, or following the OS when an app opts into data-qs-theme=\"system\". */"]
    L += theme('[data-qs-theme="dark"]', DARK, DATA_DARK, "dark")
    L += ["@media (prefers-color-scheme: dark) {"] + ["  " + x for x in theme('[data-qs-theme="system"]', DARK, DATA_DARK, "dark")] + ["}"]
    L += ["", "/* Density: operational surfaces (Business OS, Deals, Admin) may opt into compact rows. */",
          '[data-qs-density="compact"] { --qs-size-row-standard: 36px; --qs-size-control-standard: 32px; --qs-text-ui: 0.8125rem; }',
          "", "/* Reduced motion: no spatial movement; state changes stay perceivable through a short opacity change. */",
          "@media (prefers-reduced-motion: reduce) {",
          "  :root { --qs-motion-duration-standard: 0ms; --qs-motion-duration-slow: 0ms; --qs-motion-duration-page: 0ms; --qs-motion-distance: 0px; }",
          "}", "", "/* QVS 3 compatibility layer. Remove each alias once no app references it (see migration guide). */", ":root {"]
    themed = {f"--qs-{name}" for name in (*LIGHT, *DARK)}
    for k, v in LEGACY.items():
        # Names the themes already define must not be redeclared here: this later :root rule would
        # override the dark theme, and a self-reference would make the property invalid.
        if v is None or k in themed:
            continue
        L.append(f"  {k}: {v};")
    L.append("}")
    L.append('[data-qs-theme="dark"] { --qs-text-muted: var(--qs-text-tertiary); }')
    return "\n".join(L) + "\n"


def dtcg():
    col = lambda v: {"$type": "color", "$value": v}
    t = {"$description": "Quincestone Global Design System tokens, QVS 4 (proposal). Generated by tokens.py.",
         "color": {"brand": {k: col(v) for k, v in BRAND.items()}}}
    for name, ramp in RAMPS.items():
        t["color"][name] = {k: col(v) for k, v in ramp.items()}
    t["color"]["data"] = {"light": {str(i): col(v) for i, v in enumerate(DATA, 1)}, "dark": {str(i): col(v) for i, v in enumerate(DATA_DARK, 1)}}
    ref = lambda v: v if v.startswith("#") else "{color." + v + "}"
    t["theme"] = {"light": {k: col(ref(v)) for k, v in LIGHT.items()}, "dark": {k: col(ref(v)) for k, v in DARK.items()}}
    t["font"] = {"family": {k: {"$type": "fontFamily", "$value": v} for k, v in FONT.items()}}
    t["typography"] = {n: {"$type": "typography", "$value": {"fontFamily": "{font.family.sans}", "fontSize": {"min": f"{lo}px", "max": f"{hi}px", "fluid": clamp(lo, hi)},
                                                             "lineHeight": lh, "letterSpacing": tr, "fontWeight": wt}} for n, ((lo, hi), lh, tr, wt) in TYPE.items()}
    dim = lambda v: {"$type": "dimension", "$value": f"{v}px"}
    t["space"] = {k: dim(v) for k, v in SPACE.items()}
    t["radius"] = {k: dim(v) for k, v in RADIUS.items()}
    t["size"] = {k: dim(v) for k, v in SIZE.items()}
    t["layout"] = {k: {"$type": "dimension" if "px" in v or "clamp" in v or "ch" in v else "number", "$value": v} for k, v in LAYOUT.items()}
    t["breakpoint"] = {k: dim(v) for k, v in BREAKPOINTS.items()}
    t["motion"] = {k: {"$type": "duration" if k.startswith("duration") else ("cubicBezier" if k.startswith("ease") else "dimension"),
                       "$value": ([float(x) for x in re.findall(r"[\d.]+", v)] if k.startswith("ease") else v)} for k, v in MOTION.items()}
    t["elevation"] = {k: {"$type": "shadow", "$value": v} for k, v in ELEVATION.items()}
    t["z"] = {k: {"$type": "number", "$value": v} for k, v in Z.items()}
    return t


def build_ts():
    light = {k: resolve(v) for k, v in LIGHT.items()}
    dark = {k: resolve(v) for k, v in DARK.items()}
    body = {
        "brand": BRAND, "ramps": RAMPS, "data": {"light": DATA, "dark": DATA_DARK},
        "theme": {"light": light, "dark": dark}, "font": FONT,
        "type": {n: {"minPx": lo, "maxPx": hi, "fluid": clamp(lo, hi), "lineHeight": lh, "tracking": tr, "weight": wt} for n, ((lo, hi), lh, tr, wt) in TYPE.items()},
        "space": SPACE, "radius": RADIUS, "size": SIZE, "layout": LAYOUT, "breakpoint": BREAKPOINTS, "motion": MOTION, "z": Z,
    }
    return ("/* Generated by tokens.py. QVS 4 tokens for TypeScript consumers (charts, canvas, email). */\n"
            f"export const tokens = {json.dumps(body, indent=2)} as const;\n\n"
            "export type ThemeName = keyof typeof tokens.theme;\n"
            "export type SemanticColor = keyof typeof tokens.theme.light;\n"
            "export const cssVar = (name: SemanticColor) => `var(--qs-${name})` as const;\n")


# --------------------------------------------------------------------------- contrast verification
def lum(h):
    h = h.lstrip("#")[:6]
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def blend(fg, bg):
    """Composite an 8-digit hex over an opaque background."""
    fg = fg.lstrip("#")
    if len(fg) == 6:
        return "#" + fg
    a = int(fg[6:8], 16) / 255
    b = bg.lstrip("#")
    mix = [round(int(fg[i:i + 2], 16) * a + int(b[i:i + 2], 16) * (1 - a)) for i in (0, 2, 4)]
    return "#" + "".join(f"{x:02X}" for x in mix)


def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


# (foreground, background, requirement, use)
PAIRS = [
    ("text-primary", "bg-canvas", 4.5, "Body text on canvas"),
    ("text-primary", "bg-surface", 4.5, "Body text on surface"),
    ("text-primary", "bg-subtle", 4.5, "Body text on subtle"),
    ("text-primary", "bg-sunken", 4.5, "Body text on sunken"),
    ("text-primary", "bg-raised", 4.5, "Body text on raised"),
    ("text-secondary", "bg-canvas", 4.5, "Secondary text"),
    ("text-secondary", "bg-surface", 4.5, "Secondary text on surface"),
    ("text-secondary", "bg-subtle", 4.5, "Secondary text on subtle"),
    ("text-secondary", "bg-sunken", 4.5, "Secondary text on sunken"),
    ("text-tertiary", "bg-canvas", 4.5, "Tertiary text (metadata)"),
    ("text-tertiary", "bg-surface", 4.5, "Tertiary text on surface"),
    ("text-tertiary", "bg-subtle", 4.5, "Tertiary text on subtle"),
    ("text-link", "bg-canvas", 4.5, "Links"),
    ("text-link", "bg-surface", 4.5, "Links on surface"),
    ("text-brand", "bg-surface", 4.5, "Brand text"),
    ("text-inverse", "bg-inverse", 4.5, "Inverse text"),
    ("inverse-link", "bg-inverse", 4.5, "Action link in a toast"),
    ("inverse-success", "bg-inverse", 3.0, "Success icon in a toast"),
    ("inverse-error", "bg-inverse", 3.0, "Error icon in a toast"),
    ("action-primary-text", "action-primary", 4.5, "Primary button label"),
    ("action-primary-text", "action-primary-hover", 4.5, "Primary button label, hover"),
    ("action-secondary-text", "bg-surface", 4.5, "Secondary button label"),
    ("text-on-brand", "bg-brand", 4.5, "Text on brand fill"),
    ("text-primary", "bg-selected", 4.5, "Selected row text"),
    ("text-brand", "bg-selected", 4.5, "Selected nav item"),
    ("success-text", "success-bg", 4.5, "Success message"),
    ("warning-text", "warning-bg", 4.5, "Warning message"),
    ("error-text", "error-bg", 4.5, "Error message"),
    ("info-text", "info-bg", 4.5, "Info message"),
    ("success-text", "bg-surface", 4.5, "Success text inline"),
    ("warning-text", "bg-surface", 4.5, "Warning text inline"),
    ("error-text", "bg-surface", 4.5, "Error text inline"),
    ("info-text", "bg-surface", 4.5, "Info text inline"),
    ("highlight-text", "highlight", 4.5, "Highlight chip"),
    ("border-control", "bg-surface", 3.0, "Input border (non-text, 1.4.11)"),
    ("border-control", "bg-canvas", 3.0, "Input border on canvas (1.4.11)"),
    ("border-strong", "bg-surface", 3.0, "Strong divider / checkbox (1.4.11)"),
    ("focus-color", "bg-canvas", 3.0, "Focus ring (2.4.13)"),
    ("focus-color", "bg-surface", 3.0, "Focus ring on surface (2.4.13)"),
    ("symbol", "bg-canvas", 3.0, "Symbol (graphical object)"),
    ("accent", "bg-surface", 3.0, "Accent indicators"),
    ("text-disabled", "bg-surface", 0, "Disabled text (exempt, reported)"),
]


def contrast_report():
    rows = []
    for theme_name, t in (("light", LIGHT), ("dark", DARK)):
        canvas = resolve(t["bg-canvas"])
        for fg, bg, req, use in PAIRS:
            bgv = blend(resolve(t[bg]), canvas)
            fgv = blend(resolve(t[fg]), bgv)
            r = ratio(fgv, bgv)
            rows.append({"theme": theme_name, "fg": fg, "bg": bg, "fgHex": fgv, "bgHex": bgv, "ratio": round(r, 2),
                         "required": req, "pass": r >= req, "use": use})
    # Brand pairings used in lockups and icons
    for fg, bg, use in [("#146B5A", "#F5F2E9", "Forest symbol on Chalk"), ("#146B5A", "#FFFFFF", "Forest symbol on White"),
                        ("#F5F2E9", "#146B5A", "Chalk symbol on Forest (app icon)"), ("#18221E", "#F5F2E9", "Charcoal wordmark on Chalk"),
                        ("#F5F2E9", "#18221E", "Chalk on Charcoal"), ("#83CBB2", "#10231D", "Mint on Deep Forest"),
                        ("#D9AA47", "#18221E", "Quince accent on Charcoal"), ("#D9AA47", "#146B5A", "Quince on Forest: PROHIBITED pairing (retires the #171 Forest + Quince icon variant)"), ("#D9AA47", "#F5F2E9", "Quince on Chalk: PROHIBITED pairing")]:
        r = ratio(fg, bg)
        rows.append({"theme": "brand", "fg": fg, "bg": bg, "fgHex": fg, "bgHex": bg, "ratio": round(r, 2), "required": 3.0, "pass": r >= 3.0, "use": use})
    return rows


def legacy_coverage(css):
    defined = set(re.findall(r"(--[a-zA-Z0-9-]+)\s*:", css))
    old = open(os.path.join(REPO, "packages/config/src/brand.css")).read()
    old_defined = set(re.findall(r"(--[a-zA-Z0-9-]+)\s*:", old))
    used = set()
    for root, _, files in os.walk(os.path.join(REPO, "apps")):
        if "node_modules" in root or ".next" in root or "/dist" in root:
            continue
        for f in files:
            if f.endswith((".css", ".tsx", ".ts", ".jsx", ".js")):
                try:
                    used |= set(re.findall(r"var\((--[a-zA-Z0-9-]+)", open(os.path.join(root, f), errors="ignore").read()))
                except Exception:
                    pass
    needed = sorted(u for u in used if u in old_defined)
    missing = [u for u in needed if u not in defined]
    old_missing = sorted(o for o in old_defined if o not in defined)
    return needed, missing, old_missing


if __name__ == "__main__":
    os.makedirs(TOKENS_DIR, exist_ok=True)
    os.makedirs(VERIFY_DIR, exist_ok=True)
    css = build_css()
    open(f"{TOKENS_DIR}/tokens.css", "w").write(css)
    open(f"{TOKENS_DIR}/quincestone.tokens.json", "w").write(json.dumps(dtcg(), indent=2) + "\n")
    open(f"{TOKENS_DIR}/tokens.ts", "w").write(build_ts())
    rows = contrast_report()
    json.dump(rows, open(f"{VERIFY_DIR}/contrast.json", "w"), indent=2)
    md = ["# Contrast verification (computed)", "", "WCAG 2.2 relative-luminance ratios computed from the token values by `tokens.py`. Translucent tokens are composited over their theme canvas first.", "",
          "| Theme | Foreground | Background | Ratio | Required | Result | Use |", "| --- | --- | --- | ---: | ---: | --- | --- |"]
    for r in rows:
        res = "exempt" if r["required"] == 0 else ("pass" if r["pass"] else ("fails; prohibited by misuse rule" if "PROHIBITED" in r["use"] else "FAIL"))
        md.append(f"| {r['theme']} | `{r['fg']}` {r['fgHex']} | `{r['bg']}` {r['bgHex']} | {r['ratio']:.2f} | {r['required'] or '-'} | {res} | {r['use']} |")
    fails = [r for r in rows if r["required"] and not r["pass"] and "PROHIBITED" not in r["use"]]
    md += ["", f"**{len(rows)} pairings checked, {len(fails)} failures.**"]
    open(f"{VERIFY_DIR}/contrast.md", "w").write("\n".join(md) + "\n")
    needed, missing, old_missing = legacy_coverage(css)
    open(f"{VERIFY_DIR}/legacy-coverage.md", "w").write(
        "# QVS 3 name coverage (computed)\n\n"
        f"Apps reference {len(needed)} custom properties that QVS 3 (`packages/config/src/brand.css`) defines. "
        f"QVS 4 `tokens.css` defines {len(needed) - len(missing)} of them.\n\n"
        + ("Missing: " + ", ".join(f"`{m}`" for m in missing) + "\n" if missing else "None missing.\n")
        + f"\nQVS 3 names with no QVS 4 definition (not referenced by apps, safe to drop): {', '.join(f'`{m}`' for m in old_missing) or 'none'}.\n")
    print(f"contrast: {len(rows)} pairs, {len(fails)} fail")
    for r in fails:
        print("  FAIL", r["theme"], r["fg"], "on", r["bg"], r["ratio"])
    print(f"legacy: {len(needed)} needed, missing {missing}, old-only {old_missing}")
