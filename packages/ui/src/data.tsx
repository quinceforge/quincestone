"use client";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "./icons/icon";
import { cx } from "./cx";

/* ------------------------------------------------------------------ data table */
export type Column<Row> = {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Plain value used for sorting. Omit to make the column unsortable. */
  sortValue?: (row: Row) => string | number;
  align?: "start" | "end";
  /** Numeric columns use tabular figures and end alignment. */
  numeric?: boolean;
  /** Shown as the row title when the table stacks below `md`. */
  primary?: boolean;
  width?: string;
  hideBelow?: "md" | "lg";
};

/**
 * Operational table. Semantic <table> with a caption, sortable column buttons with aria-sort,
 * optional row selection, and a stacked layout below `md` (no horizontal scrolling of key data).
 */
export function DataTable<Row extends { id: string }>({ caption, columns, rows, selectable, density = "standard", toolbar, empty, loading, rowHref }: {
  caption: string; columns: Column<Row>[]; rows: Row[]; selectable?: boolean; density?: "compact" | "standard";
  toolbar?: ReactNode; empty?: ReactNode; loading?: boolean; rowHref?: (row: Row) => string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "ascending" | "descending" } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const v = col.sortValue;
    return [...rows].sort((a, b) => (v(a) < v(b) ? -1 : v(a) > v(b) ? 1 : 0) * (sort.dir === "ascending" ? 1 : -1));
  }, [rows, sort, columns]);
  const all = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div className={cx("qs-table", `qs-table--${density}`)} aria-busy={loading || undefined}>
      {toolbar || selected.size > 0 ? (
        <div className="qs-table__toolbar">
          {selected.size > 0 ? <p className="qs-table__selection" role="status">{selected.size} selected</p> : toolbar}
        </div>
      ) : null}
      <table>
        <caption className="qs-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {selectable ? <th scope="col" className="qs-table__select"><input type="checkbox" aria-label="Select all rows" checked={all} onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))} /></th> : null}
            {columns.map((c) => {
              const dir = sort?.key === c.key ? sort.dir : undefined;
              return (
                <th key={c.key} scope="col" aria-sort={c.sortValue ? dir ?? "none" : undefined} style={c.width ? { width: c.width } : undefined}
                  className={cx((c.numeric || c.align === "end") && "is-end", c.hideBelow && `hide-below-${c.hideBelow}`)}>
                  {c.sortValue ? (
                    <button type="button" className="qs-table__sort" onClick={() => setSort({ key: c.key, dir: dir === "ascending" ? "descending" : "ascending" })}>
                      {c.header}<Icon name={dir === "ascending" ? "sort-asc" : dir === "descending" ? "sort-desc" : "sort"} size={16} decorative />
                    </button>
                  ) : c.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading ? Array.from({ length: 4 }, (_, i) => (
            <tr key={`s${i}`} className="is-loading">{selectable ? <td /> : null}{columns.map((c) => <td key={c.key} className={c.hideBelow && `hide-below-${c.hideBelow}`}><span className="qs-skeleton" style={{ width: c.numeric ? "40%" : "70%", height: 10 }} /></td>)}</tr>
          )) : sorted.map((r) => (
            <tr key={r.id} aria-selected={selectable ? selected.has(r.id) : undefined}>
              {selectable ? <td className="qs-table__select"><input type="checkbox" aria-label={`Select row ${r.id}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td> : null}
              {columns.map((c) => (
                <td key={c.key} data-label={c.header} className={cx((c.numeric || c.align === "end") && "is-end", c.numeric && "is-numeric", c.primary && "is-primary", c.hideBelow && `hide-below-${c.hideBelow}`)}>
                  {c.primary && rowHref ? <a href={rowHref(r)} className="qs-table__row-link">{c.cell(r)}</a> : c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 ? <div className="qs-table__empty">{empty}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ record display */
export function DescriptionList({ items, columns = 1 }: { items: Array<{ term: ReactNode; detail: ReactNode }>; columns?: 1 | 2 }) {
  return <dl className={cx("qs-dl", columns === 2 && "qs-dl--two")}>{items.map((it, i) => <div key={i} className="qs-dl__row"><dt>{it.term}</dt><dd>{it.detail}</dd></div>)}</dl>;
}

/** A single figure with its label, unit and source. Values must come from the server; no estimates without a label. */
export function Stat({ label, value, unit, context, trend }: { label: string; value: ReactNode; unit?: string; context?: ReactNode; trend?: { direction: "up" | "down" | "flat"; text: string } }) {
  return (
    <div className="qs-stat">
      <dt className="qs-stat__label">{label}</dt>
      <dd className={cx("qs-stat__value", typeof value === "string" && !/^[\d.,\s%]+$/.test(value) && "is-text")}>{value}{unit ? <span className="qs-stat__unit">{unit}</span> : null}</dd>
      {trend ? <dd className={cx("qs-stat__trend", `is-${trend.direction}`)}>{trend.text}</dd> : null}
      {context ? <dd className="qs-stat__context">{context}</dd> : null}
    </div>
  );
}
export function StatGroup({ children, label }: { children: ReactNode; label: string }) {
  return <dl className="qs-stat-group" aria-label={label}>{children}</dl>;
}

/** Event history: append-only, newest first, actor and authority always visible. */
export function Timeline({ events }: { events: Array<{ id: string; title: ReactNode; actor?: ReactNode; time: string; detail?: ReactNode; tone?: "neutral" | "success" | "warning" | "error" | "accent" }> }) {
  return (
    <ol className="qs-timeline">
      {events.map((e) => (
        <li key={e.id} className={cx("qs-timeline__event", e.tone && `is-${e.tone}`)}>
          <span className="qs-timeline__marker" aria-hidden="true" />
          <div className="qs-timeline__content">
            <p className="qs-timeline__title">{e.title}</p>
            <p className="qs-timeline__meta">{e.actor ? <>{e.actor}<span aria-hidden="true"> · </span></> : null}<time>{e.time}</time></p>
            {e.detail ? <div className="qs-timeline__detail">{e.detail}</div> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Formats money with Intl; the amount always comes from the server in minor units. */
export function Price({ minor, currency, locale = "en-IE", compareAtMinor, size = "md" }: { minor: number; currency: string; locale?: string; compareAtMinor?: number; size?: "sm" | "md" | "lg" }) {
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency });
  // Intl defaults fraction digits to the currency's ISO 4217 minor unit (EUR 2, JPY 0, KWD 3).
  const scale = 10 ** (fmt.resolvedOptions().maximumFractionDigits ?? 2);
  return (
    <span className={cx("qs-price", `qs-price--${size}`)}>
      <span className="qs-price__amount">{fmt.format(minor / scale)}</span>
      {compareAtMinor ? <s className="qs-price__compare"><span className="qs-visually-hidden">Previously </span>{fmt.format(compareAtMinor / scale)}</s> : null}
    </span>
  );
}

export function Avatar({ name, size = 32 }: { name: string; size?: 24 | 32 | 40 }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return <span className="qs-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{initials}</span>;
}

/** Toolbar above a list: search, filters, view options. Wraps; never scrolls horizontally. */
export function FilterBar({ children, summary }: { children: ReactNode; summary?: ReactNode }) {
  return <div className="qs-filter-bar" role="group" aria-label="Filters">{children}{summary ? <div className="qs-filter-bar__summary">{summary}</div> : null}</div>;
}
