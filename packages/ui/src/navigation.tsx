"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon, type IconName } from "./icons/icon";
import { QuincestoneLockup, QuincestoneSymbol, type QuincestoneApp } from "./brand/logo";
import { cx } from "./cx";
import { SkipLink } from "./primitives";

export type NavItem = { label: string; href: string; icon?: IconName; current?: boolean; badge?: ReactNode };
export type NavGroup = { label?: string; items: NavItem[] };

/* ------------------------------------------------------------------ public sites (Corporate, Shop) */
/**
 * Header for public sites. Primary links collapse into a disclosure below `lg`.
 * The lockup links home; app descriptor comes from the lockup, never from styled text.
 */
/** `drawerExtra` holds actions that leave the bar on small screens (for example Account), so nothing is lost below `sm`. */
export function SiteHeader({ app = "corporate", nav, actions, sub, drawerExtra, menuLabel = "Menu" }: { app?: QuincestoneApp; nav: NavItem[]; actions?: ReactNode; sub?: ReactNode; drawerExtra?: ReactNode; menuLabel?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <header className="qs-site-header" data-open={open || undefined}>
      <div className="qs-site-header__bar">
        <a href="/" className="qs-site-header__brand"><QuincestoneLockup app={app} height={24} /></a>
        <nav aria-label="Primary" className="qs-site-header__nav">
          <ul>{nav.map((n) => <li key={n.href}><a href={n.href} aria-current={n.current ? "page" : undefined}>{n.label}</a></li>)}</ul>
        </nav>
        <div className="qs-site-header__actions">{actions}</div>
        <button type="button" className="qs-site-header__toggle qs-icon-button qs-icon-button--standard qs-icon-button--ghost" aria-expanded={open} aria-controls={id} aria-label={menuLabel} onClick={() => setOpen(!open)}>
          <Icon name={open ? "close" : "menu"} size={24} decorative />
        </button>
      </div>
      {sub ? <div className="qs-site-header__sub">{sub}</div> : null}
      <div id={id} className="qs-site-header__drawer" hidden={!open}>
        <nav aria-label="Primary, mobile"><ul>{nav.map((n) => <li key={n.href}><a href={n.href} aria-current={n.current ? "page" : undefined}>{n.label}<Icon name="chevron-right" size={16} decorative /></a></li>)}</ul></nav>
        {actions ? <div className="qs-site-header__drawer-actions">{actions}</div> : null}
        {drawerExtra ? <div className="qs-site-header__drawer-extra">{drawerExtra}</div> : null}
      </div>
    </header>
  );
}

export function SiteFooter({ app = "corporate", groups, legal, note }: { app?: QuincestoneApp; groups: Array<{ title: string; links: Array<{ label: string; href: string }> }>; legal: Array<{ label: string; href: string }>; note?: ReactNode }) {
  return (
    <footer className="qs-site-footer">
      <div className="qs-site-footer__top">
        <div className="qs-site-footer__brand"><QuincestoneLockup app={app} height={28} /><p>Intent into outcomes.</p></div>
        {groups.map((g) => (
          <nav key={g.title} aria-label={g.title} className="qs-site-footer__group">
            <h2>{g.title}</h2>
            <ul>{g.links.map((l) => <li key={l.label}><a href={l.href}>{l.label}</a></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="qs-site-footer__legal">
        <p>{note}</p>
        <ul>{legal.map((l) => <li key={l.label}><a href={l.href}>{l.label}</a></li>)}</ul>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ authenticated applications */
/**
 * Shell for Account, Business OS, Deals and Admin: sidebar (rail below `xl`, drawer below `md`),
 * a context bar (workspace, environment, deal) and the main region.
 */
export function AppShell({ app, groups, context, topActions, environment, children, footer }: {
  app: QuincestoneApp; groups: NavGroup[]; context?: ReactNode; topActions?: ReactNode; environment?: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="qs-app-shell" data-nav-open={open || undefined}>
      <SkipLink />
      {environment ? <div className="qs-app-shell__environment" role="note">{environment}</div> : null}
      <aside className="qs-app-shell__sidebar" aria-label="Application">
        <div className="qs-app-shell__sidebar-inner">
          <a href="/" className="qs-app-shell__brand">
            <span className="qs-app-shell__lockup"><QuincestoneLockup app={app} height={20} /></span>
            <span className="qs-app-shell__symbol"><QuincestoneSymbol size={24} /></span>
          </a>
          <SideNav groups={groups} />
          {footer ? <div className="qs-app-shell__sidebar-footer">{footer}</div> : null}
        </div>
      </aside>
      <div className="qs-app-shell__top">
        <button type="button" className="qs-app-shell__menu qs-icon-button qs-icon-button--standard qs-icon-button--ghost" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name="menu" size={24} decorative />
        </button>
        <a href="/" className="qs-app-shell__mobile-brand"><QuincestoneSymbol size={24} title="Home" /></a>
        <div className="qs-app-shell__context">{context}</div>
        <div className="qs-app-shell__actions">{topActions}</div>
      </div>
      <main id="main" className="qs-app-shell__main" tabIndex={-1}>{children}</main>
    </div>
  );
}

export function SideNav({ groups }: { groups: NavGroup[] }) {
  return (
    <nav className="qs-side-nav" aria-label="Main">
      {groups.map((g, i) => (
        <div className="qs-side-nav__group" key={g.label ?? i}>
          {g.label ? <h2 className="qs-side-nav__label">{g.label}</h2> : null}
          <ul>
            {g.items.map((n) => (
              <li key={n.href}>
                <a href={n.href} aria-current={n.current ? "page" : undefined} className="qs-side-nav__item" title={n.label}>
                  {n.icon ? <Icon name={n.icon} size={20} decorative /> : null}
                  <span className="qs-side-nav__text">{n.label}</span>
                  {n.badge ? <span className="qs-side-nav__badge">{n.badge}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Title row for a page or record. One primary action at most. */
export function PageHeader({ title, eyebrow, meta, actions, breadcrumbs, children }: { title: ReactNode; eyebrow?: ReactNode; meta?: ReactNode; actions?: ReactNode; breadcrumbs?: Array<{ label: string; href?: string }>; children?: ReactNode }) {
  return (
    <div className="qs-page-header">
      {breadcrumbs ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="qs-page-header__row">
        <div className="qs-page-header__titles">
          {eyebrow ? <p className="qs-eyebrow">{eyebrow}</p> : null}
          <h1 className="qs-page-header__title">{title}</h1>
          {meta ? <div className="qs-page-header__meta">{meta}</div> : null}
        </div>
        {actions ? <div className="qs-page-header__actions">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="qs-breadcrumbs">
      <ol>{items.map((c, i) => <li key={c.label}>{c.href && i < items.length - 1 ? <a href={c.href}>{c.label}</a> : <span aria-current="page">{c.label}</span>}</li>)}</ol>
    </nav>
  );
}

/* ------------------------------------------------------------------ tabs (WAI-ARIA tabs, automatic activation) */
export function Tabs({ label, tabs, defaultIndex = 0, onChange }: { label: string; tabs: Array<{ label: ReactNode; count?: number; panel?: ReactNode }>; defaultIndex?: number; onChange?: (i: number) => void }) {
  const [active, setActive] = useState(defaultIndex);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const base = useId();
  const select = (i: number) => { setActive(i); onChange?.(i); refs.current[i]?.focus(); };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = tabs.length - 1;
    const next = active === last ? 0 : active + 1;
    const previous = active === 0 ? last : active - 1;
    // Arrow keys follow the visual order, so they swap under right-to-left text (WAI-ARIA APG, tabs).
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const map: Record<string, number> = { ArrowRight: rtl ? previous : next, ArrowLeft: rtl ? next : previous, Home: 0, End: last };
    if (e.key in map) { e.preventDefault(); select(map[e.key]); }
  };
  return (
    <div className="qs-tabs">
      <div role="tablist" aria-label={label} className="qs-tabs__list" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={i} ref={(el) => { refs.current[i] = el; }} role="tab" type="button" id={`${base}-t${i}`} aria-controls={t.panel !== undefined ? `${base}-p${i}` : undefined}
            aria-selected={i === active} tabIndex={i === active ? 0 : -1} className="qs-tabs__tab" onClick={() => select(i)}>
            {t.label}{t.count !== undefined ? <span className="qs-tabs__count">{t.count}</span> : null}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => t.panel !== undefined ? (
        <div key={i} role="tabpanel" id={`${base}-p${i}`} aria-labelledby={`${base}-t${i}`} hidden={i !== active} tabIndex={0} className="qs-tabs__panel">{t.panel}</div>
      ) : null)}
    </div>
  );
}

/* ------------------------------------------------------------------ menu button (WAI-ARIA menu) */
export function MenuButton({ label, icon, items, align = "end" }: { label: string; icon?: IconName; align?: "start" | "end"; items: Array<{ label: string; icon?: IconName; onSelect?: () => void; href?: string; destructive?: boolean }> }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const id = useId();
  const focusItem = (i: number) => itemRefs.current[(i + items.length) % items.length]?.focus();
  useEffect(() => { if (open) focusItem(0); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = () => { setOpen(false); button.current?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    const i = itemRefs.current.findIndex((x) => x === document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); focusItem(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); focusItem(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); focusItem(0); }
    else if (e.key === "End") { e.preventDefault(); focusItem(items.length - 1); }
    else if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div className={cx("qs-menu", `qs-menu--${align}`)}>
      <button ref={button} type="button" className={icon ? "qs-icon-button qs-icon-button--standard qs-icon-button--ghost" : "qs-button qs-button--secondary qs-button--standard"}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={icon ? label : undefined}
        onClick={() => setOpen(!open)} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}>
        {icon ? <Icon name={icon} size={20} decorative /> : <><span>{label}</span><Icon name="chevron-down" size={16} decorative /></>}
      </button>
      {open ? (
        <ul id={id} role="menu" aria-label={label} className="qs-menu__list" onKeyDown={onKey}>
          {items.map((it, i) => (
            <li key={it.label} role="none">
              {it.href ? (
                <a ref={(el) => { itemRefs.current[i] = el; }} role="menuitem" tabIndex={-1} href={it.href} className={cx("qs-menu__item", it.destructive && "is-destructive")}>{it.icon ? <Icon name={it.icon} size={16} decorative /> : null}{it.label}</a>
              ) : (
                <button ref={(el) => { itemRefs.current[i] = el; }} role="menuitem" tabIndex={-1} type="button" className={cx("qs-menu__item", it.destructive && "is-destructive")} onClick={() => { it.onSelect?.(); close(); }}>{it.icon ? <Icon name={it.icon} size={16} decorative /> : null}{it.label}</button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ pagination, stepper */
export function Pagination({ page, pages, label = "Pagination" }: { page: number; pages: number; label?: string }) {
  return (
    <nav aria-label={label} className="qs-pagination">
      <a className="qs-button qs-button--ghost qs-button--compact" href={`?page=${page - 1}`} aria-disabled={page <= 1 || undefined}><Icon name="chevron-left" size={16} decorative />Previous</a>
      <span className="qs-pagination__status">Page {page} of {pages}</span>
      <a className="qs-button qs-button--ghost qs-button--compact" href={`?page=${page + 1}`} aria-disabled={page >= pages || undefined}>Next<Icon name="chevron-right" size={16} decorative /></a>
    </nav>
  );
}

/** Ordered lifecycle. Each step shows its state in text, not only through colour or shape. */
export function Stepper({ steps, label }: { label: string; steps: Array<{ label: string; state: "complete" | "current" | "upcoming" | "blocked"; detail?: string }> }) {
  const words = { complete: "Complete", current: "Current step", upcoming: "Not started", blocked: "Blocked" } as const;
  return (
    <ol className="qs-stepper" aria-label={label}>
      {steps.map((s) => (
        <li key={s.label} className={cx("qs-stepper__step", `is-${s.state}`)} aria-current={s.state === "current" ? "step" : undefined}>
          <span className="qs-stepper__marker" aria-hidden="true">{s.state === "complete" ? <Icon name="check" size={16} decorative /> : null}</span>
          <span className="qs-stepper__label">{s.label}<span className="qs-visually-hidden">, {words[s.state]}</span></span>
          {s.detail ? <span className="qs-stepper__detail">{s.detail}</span> : null}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ ecosystem switcher */
export type EcosystemDestination = { app: QuincestoneApp; label: string; href: string };
/**
 * Moves between Quincestone surfaces. Destinations must come from the server-owned allowlist in
 * `packages/config/src/brand.ts` (shopUrl, accountUrl, appUrl, dealsUrl); never from user input or
 * query parameters. Admin is never offered here: operator access is not an ecosystem hop.
 */
export function EcosystemSwitcher({ current, destinations }: { current: QuincestoneApp; destinations: EcosystemDestination[] }) {
  const items = destinations.filter((d) => d.app !== current && d.app !== "admin");
  if (items.length === 0) return null;
  return <MenuButton label="Switch Quincestone app" icon="grid" items={items.map((d) => ({ label: d.label, href: d.href }))} />;
}
