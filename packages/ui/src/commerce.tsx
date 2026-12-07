import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons/icon";
import { Price } from "./data";
import { cx } from "./cx";

/**
 * Image slot with a fixed ratio. Until real, verified media exists it renders an honest,
 * labelled placeholder (never stock or generated imagery standing in for a real product).
 */
export function MediaFrame({ ratio = "4:5", src, alt, caption, tone = "stone", label }: { ratio?: "1:1" | "4:5" | "3:2" | "16:9" | "21:9" | "2:3"; src?: string; alt?: string; caption?: ReactNode; tone?: "stone" | "mineral" | "forest" | "charcoal"; label?: string }) {
  const [w, h] = ratio.split(":").map(Number);
  return (
    <figure className="qs-media">
      <div className={cx("qs-media__frame", `qs-media__frame--${tone}`)} style={{ aspectRatio: `${w} / ${h}` }}>
        {src ? <img src={src} alt={alt ?? ""} loading="lazy" decoding="async" /> : (
          <div className="qs-media__placeholder" role="img" aria-label={label ? `Image placeholder: ${label}` : "Image placeholder"}>
            <span className="qs-media__crop qs-media__crop--tl" /><span className="qs-media__crop qs-media__crop--br" />
            {label ? <span className="qs-media__label">{label}</span> : null}
          </div>
        )}
      </div>
      {caption ? <figcaption className="qs-media__caption">{caption}</figcaption> : null}
    </figure>
  );
}

/** Product tile. No container: image, name, one-line purpose, price. Ratings and stock only when verified. */
export function ProductCard({ href, name, purpose, priceMinor, currency, mediaLabel, status }: { href: string; name: string; purpose: string; priceMinor?: number; currency?: string; mediaLabel?: string; status?: ReactNode }) {
  return (
    <article className="qs-product-card">
      <a href={href} className="qs-product-card__link">
        <MediaFrame ratio="4:5" label={mediaLabel} />
        <h3 className="qs-product-card__name">{name}</h3>
      </a>
      <p className="qs-product-card__purpose">{purpose}</p>
      <div className="qs-product-card__meta">
        {priceMinor !== undefined && currency ? <Price minor={priceMinor} currency={currency} /> : <span className="qs-product-card__pending">Price on publication</span>}
        {status}
      </div>
    </article>
  );
}

export type Department = { slug: string; label: string; icon: IconName; aisles: string[]; href: string; available: boolean };

/** Department bar under the Shop header. Departments without published products are not linked. */
export function DepartmentNav({ departments, current }: { departments: Department[]; current?: string }) {
  return (
    <nav aria-label="Departments" className="qs-department-nav">
      <ul>
        {departments.map((d) => (
          <li key={d.slug}>
            {d.available ? (
              <a href={d.href} aria-current={current === d.slug ? "page" : undefined}><Icon name={d.icon} size={20} decorative />{d.label}</a>
            ) : (
              <span className="is-unavailable" title="Arriving when products meet the Quincestone standard"><Icon name={d.icon} size={20} decorative />{d.label}<span className="qs-department-nav__soon" aria-hidden="true">Soon</span><span className="qs-visually-hidden"> (not yet available)</span></span>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function QuantityStepper({ label, value, min = 1, max = 10 }: { label: string; value: number; min?: number; max?: number }) {
  return (
    <div className="qs-quantity" role="group" aria-label={label}>
      <button type="button" aria-label="Decrease quantity" disabled={value <= min}><Icon name="minus" size={16} decorative /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Increase quantity" disabled={value >= max}><Icon name="plus" size={16} decorative /></button>
    </div>
  );
}
