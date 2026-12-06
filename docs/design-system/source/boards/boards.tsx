import type { ReactNode } from "react";
import {
  Banner, Breadcrumbs, Button, ButtonLink, Checkbox, DataTable, DepartmentNav, DescriptionList, Eyebrow, Heading, Icon, ICONS, IconButton, Input,
  Kbd, Pagination, Price, ProductCard, ProgressBar, QuincestoneLockup, QuincestoneSymbol, QuincestoneWordmark, RadioGroup, SearchField,
  SegmentedControl, Select, Skeleton, Spinner, StateMessage, Status, Stepper, Switch, Tabs, Tag, Text, TextLink, Textarea, Timeline, Toast,
  AppShell, PageHeader, CapabilityMark, type IconName, type QuincestoneApp,
} from "../../engineering/packages/ui/src";
import { tokens } from "../../engineering/packages/config/src/tokens";
import contrast from "../../verification/contrast.json";
import { departments } from "../pages/shop";

type Board = { title: string; theme?: "light" | "dark"; dir?: "ltr" | "rtl"; lang?: string; render: () => ReactNode };

function Frame({ n, title, intro, children }: { n: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="board">
      <header className="board__head">
        <div>
          <QuincestoneLockup height={24} />
          <Heading as="h1" variant="h1">{title}</Heading>
          <p>{intro}</p>
        </div>
        <div className="board__meta"><span>Quincestone Global Design System</span><span>QVS 4 proposal · Board {n}</span><span>Status: PLANNED</span></div>
      </header>
      {children}
    </div>
  );
}
const H = ({ children, note }: { children: ReactNode; note?: string }) => <h2 className="b-h">{children}{note ? <small>{note}</small> : null}</h2>;
const v = (name: string) => `var(--qs-${name})`;

/* ------------------------------------------------------------------ 01 colour */
function ColourBoard() {
  const core = Object.entries(tokens.brand);
  const ramps = Object.entries(tokens.ramps) as Array<[string, Record<string, string>]>;
  const semantic = Object.keys(tokens.theme.light);
  const brandPairs = contrast.filter((r) => r.theme === "brand");
  return (
    <Frame n="01" title="Colour and themes" intro="Eight brand colours, tonal ramps derived from them, and semantic tokens that every component uses. Light is the default theme; dark is an equal theme, not an inversion. Components never reference raw colour.">
      <H note="tokens.brand">Brand core</H>
      <div className="b-grid b-cols-4">{core.map(([k, hex]) => (
        <div className="sw" key={k}><div className="sw__chip" style={{ background: v(`color-${k}`) }} /><span className="sw__name">{k.replace("-", " ")}</span><span className="b-caption"><code>--qs-color-{k}</code> {hex}</span></div>
      ))}</div>
      <H note="tokens.ramps">Ramps</H>
      <div className="b-grid">{ramps.map(([name, ramp]) => (
        <div key={name} className="b-cell"><span className="sw__name">{name}</span>
          <div className="ramp">{Object.entries(ramp).sort((a, b) => Number(a[0]) - Number(b[0])).map(([step, hex]) => (
            <div key={step}><div className="sw__chip" style={{ background: v(`color-${name}-${step}`) }} /><span className="b-caption">{step} {hex}</span></div>
          ))}</div>
        </div>
      ))}</div>
      <H note="tokens.theme.light / tokens.theme.dark">Semantic tokens</H>
      <div className="b-grid b-cols-2">{(["light", "dark"] as const).map((t) => (
        <div key={t} data-qs-theme={t} className="b-panel">
          <p className="sw__name">{t === "light" ? "Light (default)" : "Dark"}</p>
          <div className="sem">{semantic.map((s) => <div key={s} className="sem__item"><span style={{ background: v(s) }} /><span>{s}</span></div>)}</div>
        </div>
      ))}</div>
      <H note="computed, see verification/contrast.md">Brand pairings</H>
      <div className="b-grid b-cols-3">{brandPairs.map((p) => (
        <div key={p.use} className="b-cell">
          <div className={p.pass ? "pair" : "pair pair--no"} style={{ background: p.bgHex, color: p.fgHex }}>Quincestone</div>
          <span className="b-caption">{p.use.split(":")[0]} · {p.ratio.toFixed(2)}:1</span>
        </div>
      ))}</div>
      <p className="b-note">Quince is an accent for Charcoal and Deep Forest only. Quince on Forest (2.98:1) and Quince on Chalk (1.92:1) fail the 3:1 non-text minimum, so the Forest and Quince icon variant from the identity proposal is retired. Pairing swatches above are the only place raw values appear, because they illustrate the rule.</p>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 02 typography */
function TypeBoard() {
  const scale = Object.entries(tokens.type) as Array<[string, { minPx: number; maxPx: number; lineHeight: number; tracking: string; weight: number }]>;
  const sample: Record<string, string> = { display: "Intent into outcomes.", h1: "Supply agreement", h2: "The Quincestone ecosystem", h3: "Human review", h4: "Launch gates", lead: "Products chosen to a published standard, at a fixed price.", "body-lg": "One identity for orders, saved items and the businesses you belong to.", body: "Edge recommends only. Approval needs the approver role in this workspace.", ui: "Command Center · Escalations · Policies", small: "Counted from rows below", label: "Capabilities", micro: "Updated 09:00", data: "EUR 1,204.50 · 0012 · 98.6%" };
  return (
    <Frame n="02" title="Typography" intro="Inter 4 variable (SIL OFL 1.1) for everything, JetBrains Mono (SIL OFL 1.1) for references and code. Three weights: 400, 500, 600. Sizes are fluid between the 390 and 1440 viewports and stop there.">
      <H note="tokens.type">Scale</H>
      {scale.map(([k, t]) => (
        <div className="spec" key={k}>
          <div className="spec__meta"><strong>{k}</strong><span>{t.minPx === t.maxPx ? `${t.minPx}px` : `${t.minPx} to ${t.maxPx}px`} · {t.weight}</span><span>lh {t.lineHeight} · {t.tracking}</span></div>
          <div style={{ fontSize: v(`text-${k}`), lineHeight: t.lineHeight, letterSpacing: t.tracking, fontWeight: t.weight, textTransform: k === "label" ? "uppercase" : undefined, fontFeatureSettings: k === "data" ? v("font-features-data") : undefined }}>{sample[k] ?? "Quincestone"}</div>
        </div>
      ))}
      <H>Weights and features</H>
      <div className="b-grid b-cols-3">
        <div className="b-cell"><span className="feat" style={{ fontWeight: 400 }}>Regular 400</span><span className="feat" style={{ fontWeight: 500 }}>Medium 500</span><span className="feat" style={{ fontWeight: 600 }}>Semibold 600</span><span className="b-caption">No bold 700. Emphasis comes from size and weight steps, not colour.</span></div>
        <div className="b-cell"><span className="feat">0123456789 proportional</span><span className="feat" style={{ fontFeatureSettings: v("font-features-data") }}>0123456789 tnum zero</span><span className="b-caption">Tables, prices and references use tabular figures with slashed zero.</span></div>
        <div className="b-cell"><span className="feat" style={{ fontFamily: v("font-mono") }}>QSD-0042 · ESC-0001</span><span className="feat" style={{ fontFamily: v("font-mono") }}>exact_sku_verified</span><span className="b-caption">Mono only for identifiers, keys and code.</span></div>
      </div>
      <H note="subset files: latin, latin-ext, greek, cyrillic">Script coverage</H>
      <div className="i18n-scripts">
        <span className="b-caption">Latin</span><span>Quincestone, intent into outcomes. Ærøskøbing Œuvre</span>
        <span className="b-caption">Latin extended</span><span>Łódź, Kraków · İstanbul · Brașov · Čeština · Tiếng Việt: Hợp đồng</span>
        <span className="b-caption">Greek</span><span>Συμφωνία προμήθειας · Ανθρώπινος έλεγχος</span>
        <span className="b-caption">Cyrillic</span><span>Договор поставки · Проверка человеком</span>
      </div>
      <p className="b-note">Arabic, Hebrew, CJK and Indic scripts are not in Inter. They fall back to platform system fonts through the stack until a governed pairing is chosen (DEFERRED).</p>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 03 layout */
function LayoutBoard() {
  const space = Object.entries(tokens.space as Record<string, number>).filter(([, val]) => val > 0).sort((a, b) => a[1] - b[1]);
  const radius = Object.entries(tokens.radius as Record<string, number>);
  const bps = Object.entries(tokens.breakpoint as Record<string, number>);
  const sizes = Object.entries(tokens.size as Record<string, number>).filter(([k]) => k.startsWith("control") || k.startsWith("hit"));
  return (
    <Frame n="03" title="Space, grid and shape" intro="A 4 px base. Twelve columns on wide screens, eight on tablets, four on phones. Small radii: the brand is architectural, not soft.">
      <div className="b-grid b-cols-2">
        <div>
          <H note="tokens.space">Spacing</H>
          <table className="b-table"><tbody>{space.map(([k, val]) => (
            <tr key={k}><td className="b-code">--qs-space-{k}</td><td className="num">{val}px</td><td style={{ width: "60%" }}><div className="bar" style={{ width: val }} /></td></tr>
          ))}</tbody></table>
        </div>
        <div>
          <H note="tokens.radius">Radius</H>
          <div className="b-row">{radius.map(([k, val]) => <div key={k} className="b-cell"><div className="radius-sample" style={{ borderRadius: val }} /><span className="b-caption">{k} · {val}px</span></div>)}</div>
          <H note="tokens.size">Control heights</H>
          <div className="b-row">
            <Button size="compact">Compact 32</Button><Button>Standard 40</Button><Button size="large">Large 48</Button><Button size="hero">Hero 52</Button>
          </div>
          <table className="b-table mt-4"><tbody>{sizes.map(([k, val]) => <tr key={k}><td className="b-code">--qs-size-{k}</td><td className="num">{val}px</td></tr>)}</tbody></table>
          <p className="b-note">Every target is at least 24 px (WCAG 2.5.8) and at least 44 px on coarse pointers, where controls grow to the hit minimum.</p>
          <H note="tokens.breakpoint">Breakpoints</H>
          <div className="bp">{bps.map(([k, val]) => <span key={k} style={{ insetInlineStart: `${(val / 1760) * 100}%` }}>{k} {val}</span>)}</div>
          <H note="tokens.layout">Grid</H>
          {[12, 8, 4].map((c) => <div key={c} className="b-cell mt-3"><div className="grid-demo" style={{ gridTemplateColumns: `repeat(${c}, 1fr)`, height: 40 }}>{Array.from({ length: c }, (_, i) => <div key={i} />)}</div><span className="b-caption">{c} columns · gutter fluid 16 to 40 px</span></div>)}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 04/05 components */
function ComponentsBoard({ theme }: { theme: "light" | "dark" }) {
  type Row = { id: string; name: string; state: string; amount: number };
  const rows: Row[] = [{ id: "1", name: "Row A", state: "Open", amount: 1200 }, { id: "2", name: "Row B", state: "Agreed", amount: 860 }, { id: "3", name: "Row C", state: "Blocked", amount: 42 }];
  return (
    <Frame n={theme === "light" ? "04" : "05"} title={`Components, ${theme} theme`} intro="The @quincestone/ui library rendered from source. Forced states (hover, focus) are shown with the same tokens the live states use.">
      <div className="b-grid b-cols-3">
        <div className="comp-frame"><h3>Buttons</h3>
          <div className="b-row"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button variant="tertiary">Tertiary</Button></div>
          <div className="b-row"><Button variant="ghost">Ghost</Button><Button variant="destructive" icon="trash">Delete</Button><Button disabled>Disabled</Button></div>
          <div className="b-row"><Button className="force-hover">Hover</Button><Button className="force-focus">Focus</Button><Button loading>Saving</Button></div>
          <div className="b-row"><IconButton icon="more" label="More actions" /><IconButton icon="edit" label="Edit" variant="secondary" /><ButtonLink href="#" variant="secondary" iconEnd="arrow-right">Link button</ButtonLink><TextLink href="#">Text link</TextLink></div>
        </div>
        <div className="comp-frame"><h3>Text fields</h3>
          <Input label="Full name" defaultValue="Full Name" />
          <Input label="Email" defaultValue="name@" error="Enter an email address like name@example.com" />
          <Input label="Amount" prefix="EUR" defaultValue="0.00" helpText="Minor units are stored server-side." />
          <Input label="Disabled" disabled defaultValue="Read only value" />
        </div>
        <div className="comp-frame"><h3>Choice</h3>
          <Select label="Term" options={[{ value: "a", label: "Payment" }]} />
          <SearchField label="Search" shortcut="/" />
          <Checkbox label="Email me when the deal changes" defaultChecked />
          <RadioGroup legend="Delivery" name="d" defaultValue="s" orientation="horizontal" options={[{ value: "s", label: "Standard" }, { value: "x", label: "Express" }]} />
          <Switch label="Two-step verification" defaultChecked />
          <SegmentedControl legend="View" name="v" defaultValue="l" options={[{ value: "l", label: "List" }, { value: "b", label: "Board" }]} />
        </div>
        <div className="comp-frame"><h3>Status and tags</h3>
          <div className="b-row">{(["neutral", "success", "warning", "error", "info", "accent", "pending"] as const).map((t) => <Status key={t} tone={t}>{t}</Status>)}</div>
          <div className="b-row">{(["neutral", "success", "warning", "error", "info", "accent", "pending"] as const).map((t) => <Status key={t} tone={t} subtle>{t}</Status>)}</div>
          <div className="b-row"><Tag>Drive</Tag><Tag onRemove={() => undefined}>Removable</Tag><Kbd>⌘K</Kbd></div>
          <Price minor={129900} currency="EUR" compareAtMinor={149900} size="lg" />
        </div>
        <div className="comp-frame"><h3>Navigation</h3>
          <Breadcrumbs items={[{ label: "Deals", href: "#" }, { label: "QSD-0000" }]} />
          <Tabs label="Example" tabs={[{ label: "Overview" }, { label: "Terms", count: 6 }, { label: "History" }]} />
          <Pagination page={2} pages={8} />
          <div className="static-menu qs-menu"><ul role="menu" aria-label="Example menu" className="qs-menu__list"><li role="none"><button role="menuitem" type="button" className="qs-menu__item"><Icon name="edit" size={16} decorative />Rename</button></li><li role="none"><button role="menuitem" type="button" className="qs-menu__item"><Icon name="copy" size={16} decorative />Duplicate</button></li><li role="none"><button role="menuitem" type="button" className="qs-menu__item is-destructive"><Icon name="trash" size={16} decorative />Delete</button></li></ul></div>
        </div>
        <div className="comp-frame"><h3>Stepper and timeline</h3>
          <Stepper label="Example" steps={[{ label: "Draft", state: "complete" }, { label: "Review", state: "current" }, { label: "Blocked", state: "blocked" }, { label: "Agreed", state: "upcoming" }]} />
          <Timeline events={[{ id: "a", title: "Offer received", actor: "Counterparty B", time: "Placeholder", tone: "accent" }, { id: "b", title: "Offer sent", actor: "Full Name", time: "Placeholder" }]} />
        </div>
        <div className="comp-frame" style={{ gridColumn: "span 2" }}><h3>Data table</h3>
          <DataTable caption="Example" selectable columns={[
            { key: "name", header: "Name", cell: (r: Row) => r.name, primary: true, sortValue: (r: Row) => r.name },
            { key: "state", header: "State", cell: (r: Row) => <Status tone={r.state === "Blocked" ? "error" : r.state === "Agreed" ? "success" : "neutral"}>{r.state}</Status> },
            { key: "amount", header: "Amount", cell: (r: Row) => <Price minor={r.amount * 100} currency="EUR" size="sm" />, numeric: true, sortValue: (r: Row) => r.amount },
          ]} rows={rows} />
          <DescriptionList columns={2} items={[{ term: "Reference", detail: "QSD-0000" }, { term: "Owner", detail: "Full Name" }]} />
        </div>
        <div className="comp-frame"><h3>Dialog</h3>
          <div className="qs-dialog qs-dialog--sm static-dialog" role="dialog" aria-label="Withdraw offer">
            <div className="qs-dialog__inner">
              <header className="qs-dialog__header"><h2 className="qs-dialog__title">Withdraw offer 3?</h2><button type="button" className="qs-icon-button qs-icon-button--compact qs-icon-button--ghost" aria-label="Close"><Icon name="close" size={20} decorative /></button></header>
              <p className="qs-dialog__description">The counterparty is told immediately. This is recorded in the deal history.</p>
              <footer className="qs-dialog__footer"><Button variant="secondary">Cancel</Button><Button variant="destructive">Withdraw</Button></footer>
            </div>
          </div>
        </div>
        <div className="comp-frame"><h3>Commerce</h3>
          <ProductCard href="#" name="Placeholder product" purpose="One line on what it is for." mediaLabel="Product image" />
        </div>
        <div className="comp-frame"><h3>Text area and feedback</h3>
          <Textarea label="Note" optional rows={2} />
          <Toast tone="success" action={<TextLink href="#">Undo</TextLink>}>Counteroffer sent</Toast>
          <ProgressBar label="Upload" value={60} />
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 06 icons */
function IconsBoard() {
  const names = Object.keys(ICONS) as IconName[];
  return (
    <Frame n="06" title="Iconography" intro="One outline family on a 24 px grid with a 1.5 px stroke at 24, butt caps and mitred corners that echo the square stone of the Set Stone symbol. Icons support a label; they never replace one, except in icon buttons that carry an accessible name.">
      <div className="b-grid" style={{ gridTemplateColumns: "240px 1fr" }}>
        <div className="b-cell"><div className="icon-grid"><span className="icon-zoom"><Icon name="drive" size={24} decorative /></span></div><span className="b-caption">Construction grid · 24 units · 2 unit padding</span>
          <div className="b-row mt-4">{([16, 20, 24] as const).map((s) => <div key={s} className="b-cell"><Icon name="agreement" size={s} decorative /><span className="b-caption">{s}</span></div>)}</div>
        </div>
        <div className="icons">{names.map((n) => <div key={n}><Icon name={n} size={24} decorative /><span>{n}</span></div>)}</div>
      </div>
      <H>Department icons</H>
      <div className="b-row">{departments.map((d) => <span key={d.slug} className="qs-capability"><Icon name={d.icon} size={20} decorative />{d.label}</span>)}</div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 07 states */
function StatesBoard() {
  return (
    <Frame n="07" title="States" intro="Every surface designs for loading, empty, partial, error, restricted, pending and success. State copy says what happened, why when known, and the one next action. Nothing claims success before the server confirms it.">
      <div className="b-grid b-cols-3">
        <div className="comp-frame"><h3>Empty</h3><StateMessage kind="empty" title="No orders yet" action={<ButtonLink href="#">Visit Shop</ButtonLink>}>Orders you place appear here with their delivery status.</StateMessage></div>
        <div className="comp-frame"><h3>Error</h3><StateMessage kind="error" title="Escalations could not load" action={<Button variant="secondary" icon="return">Try again</Button>} reference="req_0000">The workspace service did not respond. Your data has not changed.</StateMessage></div>
        <div className="comp-frame"><h3>Restricted</h3><StateMessage kind="restricted" title="You need approver access" action={<Button variant="secondary">Request access</Button>}>Only members with the Refunds approver role in Workspace A can approve this route.</StateMessage></div>
        <div className="comp-frame"><h3>Pending</h3><StateMessage kind="pending" title="Payment is being confirmed">We have not received confirmation from the payment provider yet. This page updates when it arrives.</StateMessage></div>
        <div className="comp-frame"><h3>Success</h3><StateMessage kind="success" title="Counteroffer sent" action={<ButtonLink href="#" variant="secondary">View deal</ButtonLink>}>Counterparty B has been notified. Offer 4 is now active.</StateMessage></div>
        <div className="comp-frame"><h3>Loading</h3><Skeleton width="60%" height={20} /><Skeleton /><Skeleton width="80%" /><div className="b-row"><Spinner /><Text variant="small" tone="secondary">Loading escalations</Text></div><ProgressBar label="Importing" /></div>
      </div>
      <H>Banners</H>
      <div className="b-grid b-cols-2">
        <Banner tone="info" title="Prices are shown including VAT">Shipping is calculated at checkout.</Banner>
        <Banner tone="success" title="Policy published">Refunds v3 applies to new interactions.</Banner>
        <Banner tone="warning" title="Offer expires in 2 days" action={<Button size="compact" variant="secondary">Review</Button>}>After expiry the deal returns to Negotiating.</Banner>
        <Banner tone="error" title="Media verification failed">Two images do not match the sampled product.</Banner>
      </div>
      <H>Disabled versus read-only</H>
      <div className="b-grid b-cols-3">
        <Input label="Disabled" disabled defaultValue="Not editable here" helpText="Say why, nearby." />
        <Input label="Read only" readOnly defaultValue="QSD-0000" />
        <Button disabled>Approve launch</Button>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 08 navigation architecture */
function NavigationBoard() {
  const apps: Array<{ app: QuincestoneApp; name: string; host: string; pattern: string; groups: Array<[string | null, string[]]> }> = [
    { app: "corporate", name: "Corporate", host: "quincestone.com", pattern: "SiteHeader + SiteFooter", groups: [[null, ["Platform", "Edge", "Business", "Commerce", "Deals", "Search", "Sign in", "Create account"]]] },
    { app: "shop", name: "Shop", host: "shop.quincestone.com", pattern: "SiteHeader + DepartmentNav", groups: [[null, ["Shop all", "Our standard", "Help", "Search", "Account", "Bag"]], ["Departments", ["Drive", "Living", "Travel", "Work (planned)", "Tech (planned)"]]] },
    { app: "account", name: "Account", host: "app.quincestone.com/account", pattern: "AppShell", groups: [[null, ["Overview", "Orders", "Saved", "Addresses", "Businesses", "Support"]], ["Settings", ["Profile", "Security", "Notifications", "Payments"]]] },
    { app: "business-os", name: "Business OS", host: "app.quincestone.com", pattern: "AppShell + workspace switch", groups: [["Operate", ["Command Center", "Interactions", "Traces", "Escalations", "Operational signals"]], ["Govern", ["Knowledge", "Policies", "Workflows"]], ["Platform", ["Integrations", "Settings"]]] },
    { app: "deals", name: "Deals", host: "quincestonedeals.app (hostname unconfirmed)", pattern: "AppShell + workspace switch", groups: [[null, ["Deals", "Inbox", "Trust", "Create deal"]]] },
    { app: "admin", name: "Admin", host: "Internal", pattern: "AppShell, dark, environment bar", groups: [[null, ["Overview", "Edge assessments", "Implementation proposals", "Commerce", "Media review"]]] },
  ];
  return (
    <Frame n="08" title="Navigation architecture" intro="Six applications, two shared shells. Public sites use SiteHeader; authenticated applications use AppShell. Navigation labels below are the ones in the repository today. Core and Edge are capabilities and never appear as destinations of their own inside applications.">
      <div className="arch">{apps.map((a) => (
        <div key={a.app} className="arch__app">
          <QuincestoneLockup app={a.app} height={20} />
          <span className="b-caption">{a.host}<br />{a.pattern}</span>
          <ul>{a.groups.flatMap(([g, items]) => [g ? <li key={g} className="grp">{g}</li> : null, ...items.map((i) => <li key={i}>{i}</li>)])}</ul>
        </div>
      ))}
        <div className="arch__cap"><div className="b-cell"><CapabilityMark capability="Core" /><span className="b-caption">Governed intelligence and execution primitives. Attributed in text where used.</span></div><div className="b-cell"><CapabilityMark capability="Edge" icon="signal" /><span className="b-caption">Recommends and routes. Shown as the source of a recommendation, never as the approver.</span></div></div>
      </div>
      <H>Cross-application movement</H>
      <div className="b-grid b-cols-2">
        <div className="b-cell"><div className="flow"><span>Shop</span><Icon name="arrow-right" size={16} decorative /><span>Account sign in</span><Icon name="arrow-right" size={16} decorative /><span>Allowlisted return to Shop</span></div><span className="b-caption">Return destinations come from a fixed server allowlist. Arbitrary return URLs are rejected.</span></div>
        <div className="b-cell"><div className="flow"><span>Account</span><Icon name="arrow-right" size={16} decorative /><span>Businesses</span><Icon name="arrow-right" size={16} decorative /><span>Business OS workspace</span></div><span className="b-caption">Workspace access is checked by the server after sign-in. Account identity alone grants nothing.</span></div>
        <div className="b-cell"><div className="flow"><span>Any app</span><Icon name="grid" size={16} decorative /><span>EcosystemSwitcher</span></div><span className="b-caption">Destinations come from brand.ts, never from input. Admin is never listed. Deals stays withheld until its canonical hostname is confirmed.</span></div>
        <div className="b-cell"><div className="flow"><span>Admin</span><Icon name="lock" size={16} decorative /><span>Platform operator role</span></div><span className="b-caption">Dark theme and environment bar mark operator authority on every screen.</span></div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 09 shop architecture */
function ShopBoard() {
  const map: Array<[string, string, string, string, string, string]> = [
    ["Drive", "drive", "drive", "In-car displays, Diagnostics, Organisation", "IMPLEMENTED collection", "Live when products publish"],
    ["Living", "home-outdoor + companion", "home + pet", "Home and outdoor, Pet", "IMPLEMENTED collections", "Personal Care aisle DEFERRED: no collection"],
    ["Travel", "travel", "travel", "Carry, Comfort, Power", "IMPLEMENTED collection", "Live when products publish"],
    ["Work", "none", "work", "Desk, Carry", "PLANNED", "Shown as Soon, not linked, until a collection exists"],
    ["Tech", "none", "none", "Power, Audio", "PLANNED", "Shown as Soon, not linked; needs a taxonomy decision"],
  ];
  return (
    <Frame n="09" title="Shop architecture" intro="Five presentation departments over the existing collection constraint. No migration: the database keeps collection in (travel, drive, companion, home-outdoor). Departments are a mapping in the Shop, so they can change without touching commercial records.">
      <DepartmentNav departments={departments} current="drive" />
      <H note="source: supabase/migrations/20260907205712_commerce_platform_godmode.sql">Department to collection mapping</H>
      <table className="b-table"><thead><tr><th>Department</th><th>Collection on main</th><th>If open PR #166 merges</th><th>Aisles (presentation)</th><th>Status on main</th><th>Behaviour</th></tr></thead>
        <tbody>{map.map((r) => <tr key={r[0]}><td><strong>{r[0]}</strong></td><td className="b-code">{r[1]}</td><td className="b-code">{r[2]}</td><td>{r[3]}</td><td><Status tone={r[4].startsWith("PLANNED") ? "neutral" : "success"} subtle>{r[4]}</Status></td><td>{r[5]}</td></tr>)}</tbody></table>
      <p className="b-note">Open PR #166 proposes a migration to five keys (drive, home, pet, travel, work) and customer departments Drive, Home, Pet, Travel, Work. This board shows the requested Drive, Living, Travel, Work, Tech set as a presentation layer that works over either taxonomy. Which five departments customers see is an owner decision; neither is merged.</p>
      <H>Rules</H>
      <div className="b-grid b-cols-3">
        <div className="b-cell"><strong>Publication decides visibility</strong><span className="b-caption">The public catalogue RLS policy shows a product only when lifecycle_status is active and merchandising_status and publication_state are published. No seeded product meets that, so every tile in the compositions is a placeholder.</span></div>
        <div className="b-cell"><strong>No empty departments</strong><span className="b-caption">A department without published products is shown as Soon and not linked, so no one lands on an empty page.</span></div>
        <div className="b-cell"><strong>Nothing invented</strong><span className="b-caption">Ratings, stock, delivery promises and badges render only from verified server fields. Price comes from the server in minor units.</span></div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 10 motion */
function MotionBoard() {
  const m = tokens.motion as Record<string, string>;
  const curves = Object.entries(m).filter(([k]) => k.startsWith("ease"));
  const durations = Object.entries(m).filter(([k]) => k.startsWith("duration"));
  const path = (cb: string) => {
    const [x1, y1, x2, y2] = cb.match(/[\d.]+/g)!.map(Number);
    return `M0 100 C ${x1 * 100} ${100 - y1 * 100} ${x2 * 100} ${100 - y2 * 100} 100 0`;
  };
  return (
    <Frame n="10" title="Motion" intro="Motion explains change: where something came from and where it went. Short, calm, never decorative. Reduced-motion preferences remove movement and keep opacity changes under 120 ms.">
      <div className="b-grid b-cols-2">
        <div><H note="tokens.motion">Durations</H>
          <table className="b-table"><tbody>{durations.map(([k, val]) => <tr key={k}><td className="b-code">--qs-motion-{k}</td><td className="num">{val}</td><td style={{ width: "55%" }}><div className="bar" style={{ width: `${(parseFloat(val) / 480) * 100}%` }} /></td></tr>)}</tbody></table>
          <table className="b-table mt-6"><thead><tr><th>Use</th><th>Duration</th><th>Easing</th></tr></thead><tbody>
            <tr><td>Hover, press, focus colour</td><td>fast 120</td><td>standard</td></tr>
            <tr><td>Menus, tooltips, toasts</td><td>standard 200</td><td>enter / exit</td></tr>
            <tr><td>Dialogs, drawers</td><td>slow 320</td><td>enter / exit</td></tr>
            <tr><td>Route-level transitions</td><td>page 480</td><td>standard</td></tr>
          </tbody></table>
        </div>
        <div><H>Easing</H>
          <div className="b-grid b-cols-3">{curves.map(([k, cb]) => (
            <div key={k} className="b-cell"><svg viewBox="-4 -4 108 108" className="curve" aria-hidden="true"><path className="g" d="M0 0 H100 V100 H0 Z M0 100 L100 0" /><path className="c" d={path(cb)} /></svg><span className="b-caption">--qs-motion-{k}<br /><code>{cb}</code></span></div>
          ))}</div>
          <H>Reduced motion</H>
          <p className="b-note">Under prefers-reduced-motion: reduce, the tokens set every spatial duration to 0 ms and the distance token to 0, so components inherit the change with no extra code. Verified in verification/reduced-motion.json.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 11 logo legibility */
function LogoBoard() {
  const sizes = [16, 20, 24, 32, 48, 96];
  const apps: QuincestoneApp[] = ["corporate", "shop", "account", "business-os", "deals", "admin"];
  return (
    <Frame n="11" title="Logo in product" intro="The Set Stone symbol switches to its pixel-grid drawing below 20 px and its micro drawing below 32 px, so the mortar joint stays open. Lockups name the application in the descriptor, never in styled text beside the mark.">
      <H note="16 px drawing below 20 px, micro below 32 px, master from 32 px">Symbol sizes</H>
      {(["light", "dark"] as const).map((t) => (
        <div key={t} data-qs-theme={t} className="b-panel mt-3">
          <div className="logo-row"><span className="b-caption">{t}</span>{sizes.map((s) => <div key={s} className="b-cell"><QuincestoneSymbol size={s} title={`Quincestone symbol at ${s} px`} /><span className="b-caption">{s} px · {s < 20 ? "16 px drawing" : s < 32 ? "micro" : "master"}</span></div>)}</div>
          <div className="logo-row"><span className="b-caption">accent stone<br />{t === "light" ? "Forest in light" : "Quince in dark"}</span>{sizes.map((s) => <div key={s}><QuincestoneSymbol size={s} accent decorative /></div>)}</div>
        </div>
      ))}
      <H>Application lockups</H>
      <div className="lockups">{apps.map((a) => <div key={a}><QuincestoneLockup app={a} height={28} /><span className="b-caption">app="{a}"</span></div>)}</div>
      <H>On colour</H>
      <div className="lockups">
        <div className="on-forest"><QuincestoneLockup height={28} /><span className="b-caption">White on Forest</span></div>
        <div className="on-charcoal"><QuincestoneLockup height={28} /><span className="b-caption">Chalk on Charcoal</span></div>
        <div className="on-charcoal"><QuincestoneSymbol size={48} accent decorative /><QuincestoneWordmark height={18} decorative /><span className="b-caption">Quince stone only on Charcoal or Deep Forest</span></div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 12 i18n */
const pseudo = (s: string) => "[" + s.replace(/[aeiouAEIOU]/g, (c) => ({ a: "á", e: "é", i: "í", o: "ö", u: "ü", A: "Å", E: "É", I: "Í", O: "Ö", U: "Ü" } as Record<string, string>)[c]) + " ·····]";
function I18nBoard() {
  return (
    <Frame n="12" title="Internationalisation" intro="Logical properties throughout (inline-start, inline-end), so right-to-left layouts mirror without overrides. Copy is expected to grow by 30 to 40 percent; pseudo-localised strings below test that.">
      <div className="b-grid b-cols-2">
        <div><H note='dir="rtl"'>Right to left</H>
          <div dir="rtl" lang="ar" className="mini-shell">
            <AppShell app="business-os" groups={[{ label: "تشغيل", items: [{ label: "مركز القيادة", href: "#", icon: "chart", current: true }, { label: "التصعيدات", href: "#e", icon: "flag", badge: "3" }, { label: "السياسات", href: "#p", icon: "policy" }] }]}>
              <div className="page"><PageHeader title="مركز القيادة" breadcrumbs={[{ label: "مساحة العمل أ", href: "#" }, { label: "مركز القيادة" }]} actions={<Button iconEnd="arrow-left">متابعة</Button>} />
                <div className="mt-6"><Stepper label="التقدم" steps={[{ label: "مسودة", state: "complete" }, { label: "مراجعة", state: "current" }, { label: "موافقة", state: "upcoming" }]} /></div>
                <div className="mt-6"><Input label="البريد الإلكتروني" defaultValue="name@example.com" dir="ltr" /></div>
              </div>
            </AppShell>
          </div>
          <p className="b-note">Arabic renders in the platform fallback font (Inter has no Arabic). Directional icons such as arrow-left are chosen per direction; email and references stay left to right.</p>
        </div>
        <div><H note="pseudo-locale, +40%">Expansion</H>
          <div className="b-panel b-panel--surface">
            <div className="b-row"><Button>{pseudo("Send counteroffer")}</Button><Button variant="secondary">{pseudo("Save draft")}</Button></div>
            <div className="mt-4"><Tabs label="Pseudo" tabs={[{ label: pseudo("Overview") }, { label: pseudo("Terms"), count: 6 }, { label: pseudo("History") }]} /></div>
            <div className="mt-4"><Input label={pseudo("Proposed position")} helpText={pseudo("Shown to the counterparty exactly as written.")} /></div>
            <div className="mt-4 b-row"><Status tone="warning">{pseudo("Needs approval")}</Status><Status tone="success">{pseudo("Agreed")}</Status></div>
          </div>
          <H>Formatting</H>
          <table className="b-table"><thead><tr><th>Locale</th><th>Price</th><th>Date</th></tr></thead><tbody>
            {["en-IE", "de-DE", "fr-FR", "el-GR", "vi-VN"].map((l) => <tr key={l}><td className="b-code">{l}</td><td><Price minor={129950} currency="EUR" locale={l} size="sm" /></td><td>{new Intl.DateTimeFormat(l, { dateStyle: "medium", timeZone: "UTC" }).format(Date.UTC(2026, 11, 6))}</td></tr>)}
          </tbody></table>
          <p className="b-note">Money, dates and numbers always go through Intl with the user's locale. Never concatenate translated fragments.</p>
        </div>
      </div>
    </Frame>
  );
}

export const BOARDS: Record<string, Board> = {
  "01-colour": { title: "Colour and themes", render: ColourBoard },
  "02-typography": { title: "Typography", render: TypeBoard },
  "03-layout": { title: "Space, grid and shape", render: LayoutBoard },
  "04-components-light": { title: "Components, light", render: () => <ComponentsBoard theme="light" /> },
  "05-components-dark": { title: "Components, dark", theme: "dark", render: () => <ComponentsBoard theme="dark" /> },
  "06-icons": { title: "Iconography", render: IconsBoard },
  "07-states": { title: "States", render: StatesBoard },
  "08-navigation": { title: "Navigation architecture", render: NavigationBoard },
  "09-shop-architecture": { title: "Shop architecture", render: ShopBoard },
  "10-motion": { title: "Motion", render: MotionBoard },
  "11-logo": { title: "Logo in product", render: LogoBoard },
  "12-i18n": { title: "Internationalisation", render: I18nBoard },
};
