import type { SVGProps } from "react";
import { ICONS, type IconName } from "./paths";

export type { IconName };
export { ICONS };

/** Icons that point along the reading direction. They mirror under dir="rtl" (components.css). */
const DIRECTIONAL: ReadonlySet<IconName> = new Set<IconName>(["chevron-right", "chevron-left", "arrow-right", "arrow-left", "external", "return"]);

/** Stroke icon on a 24 grid. Sizes: 16 (dense UI), 20 (default), 24 (navigation, touch). */
export function Icon({ name, size = 20, title, decorative = !title, className, ...rest }:
  Omit<SVGProps<SVGSVGElement>, "name"> & { name: IconName; size?: 16 | 20 | 24; title?: string; decorative?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={size === 16 ? 1.75 : 1.5} strokeLinecap="butt" strokeLinejoin="miter"
      className={["qs-icon", DIRECTIONAL.has(name) && "qs-icon--directional", className].filter(Boolean).join(" ")}
      {...(decorative ? { "aria-hidden": true, focusable: "false" } : { role: "img", "aria-label": title })} {...rest}>
      <path d={ICONS[name]} />
    </svg>
  );
}
