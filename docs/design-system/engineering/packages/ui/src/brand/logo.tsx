import type { SVGProps } from "react";
import { LOCKUPS, SYMBOL, SYMBOL_FULL, WORDMARK } from "./paths";
import { Icon } from "../icons/icon";
import type { IconName } from "../icons/paths";

/**
 * The Set Stone symbol. Colour comes from CSS (`--qs-symbol`, `--qs-symbol-accent`) or `currentColor`,
 * so themes recolour it without new assets. The drawing follows the rendered size: the 16 px pixel-grid
 * drawing below 20 px, the micro drawing (3u joints) below 32 px, and the master from 32 px up.
 * `accent` colours the stone only; use it only on Charcoal or Deep Forest surfaces.
 */
type Decorative = { title?: undefined; decorative: true } | { title?: string; decorative?: false };
type SymbolProps = Omit<SVGProps<SVGSVGElement>, "title"> & Decorative & { size: number; accent?: boolean };

function a11y(title: string | undefined, decorative: boolean | undefined, fallback: string) {
  return decorative ? { "aria-hidden": true as const, focusable: "false" as const } : { role: "img" as const, "aria-label": title ?? fallback };
}

function drawingFor(size: number) {
  if (size < SYMBOL.px16BelowPx) return { variant: "px16", viewBox: SYMBOL.px16.viewBox, ...SYMBOL.px16 } as const;
  if (size < SYMBOL.microBelowPx) return { variant: "micro", viewBox: SYMBOL.viewBox, ...SYMBOL.micro } as const;
  return { variant: "master", viewBox: SYMBOL.viewBox, ...SYMBOL.master } as const;
}

export function QuincestoneSymbol({ size, accent = false, title, decorative, className, ...rest }: SymbolProps) {
  const d = drawingFor(size);
  return (
    <svg viewBox={d.viewBox} width={size} height={size} className={["qs-symbol", className].filter(Boolean).join(" ")}
      data-variant={d.variant} {...a11y(title, decorative, "Quincestone")} {...rest}>
      <path className="qs-symbol__body" d={d.ring} />
      <path className={accent ? "qs-symbol__stone qs-symbol__stone--accent" : "qs-symbol__body"} d={d.stone} />
    </svg>
  );
}

export function QuincestoneWordmark({ height, title, decorative, className, ...rest }: Omit<SVGProps<SVGSVGElement>, "title"> & Decorative & { height: number }) {
  const h = WORDMARK.baseline - WORDMARK.capTop + 20; // cap height plus round overshoot above and below
  const width = Math.round((WORDMARK.width / h) * height);
  return (
    <svg viewBox={`0 ${WORDMARK.capTop - 10} ${WORDMARK.width} ${h}`} width={width} height={height}
      className={["qs-wordmark", className].filter(Boolean).join(" ")} {...a11y(title, decorative, "Quincestone")} {...rest}>
      <path d={WORDMARK.d} />
    </svg>
  );
}

export type QuincestoneApp = "corporate" | "shop" | "account" | "business-os" | "deals" | "admin";
const APP_NAMES: Record<QuincestoneApp, string> = {
  corporate: "Quincestone", shop: "Quincestone Shop", account: "Quincestone Account",
  "business-os": "Quincestone Business OS", deals: "Quincestone Deals", admin: "Quincestone Admin",
};

/** Symbol + wordmark (+ app descriptor). `height` is the symbol height in px; minimum 20 (horizontal) and 48 (stacked). */
export function QuincestoneLockup({ app = "corporate", layout = "horizontal", height, title, decorative, className, ...rest }:
  Omit<SVGProps<SVGSVGElement>, "title"> & Decorative & { app?: QuincestoneApp; layout?: "horizontal" | "stacked"; height: number }) {
  const l = LOCKUPS[`${layout}:${app}`];
  const width = Math.round((l.width / l.height) * height);
  return (
    <svg viewBox={`0 0 ${l.width} ${l.height}`} width={width} height={height}
      className={["qs-lockup", className].filter(Boolean).join(" ")} {...a11y(title, decorative, APP_NAMES[app])} {...rest}>
      <path className="qs-lockup__symbol" d={SYMBOL_FULL} transform={l.symbol} />
      <path className="qs-lockup__wordmark" d={WORDMARK.d} transform={l.wordmark} />
      {l.descriptor ? <path className="qs-lockup__descriptor" d={l.descriptor.d} transform={l.descriptor.transform} /> : null}
    </svg>
  );
}

/**
 * Core and Edge are shared capabilities, not applications: they never get a lockup.
 * They are attributed in text beside the surface that uses them.
 */
export function CapabilityMark({ capability, icon = "layers" }: { capability: "Core" | "Edge"; icon?: IconName }) {
  return (
    <span className="qs-capability">
      <Icon name={icon} size={16} decorative />
      <span>Quincestone {capability}</span>
    </span>
  );
}
