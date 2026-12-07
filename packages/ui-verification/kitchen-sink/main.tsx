// Kitchen sink for browser verification of @quincestone/ui (QVS 4 candidate). Not a product surface:
// every value below is a labelled fixture. Query parameters: theme=light|dark, dir=ltr|rtl, locale=en|pseudo.
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "@quincestone/config/theme.css";
import "@quincestone/ui/styles.css";
import "./kitchen-sink.css";
import {
  Banner, Breadcrumbs, Button, ButtonLink, CapabilityMark, Checkbox, DataTable, DescriptionList, Dialog, Divider, Eyebrow, Heading, Icon, ICONS,
  IconButton, Input, MediaFrame, MenuButton, Pagination, Price, ProductCard, ProgressBar, QuantityStepper, QuincestoneLockup, QuincestoneSymbol,
  RadioGroup, SearchField, SegmentedControl, Select, SiteHeader, SkipLink, Spinner, Stat, StatGroup, StateMessage, Status, Stepper, Switch, Tabs, Tag,
  Text, Textarea, TextLink, Timeline, Toast, ToastProvider, Tooltip, type IconName,
} from "@quincestone/ui";

const params = new URLSearchParams(location.search);
const theme = params.get("theme") === "dark" ? "dark" : "light";
const rtl = params.get("dir") === "rtl";
const pseudo = params.get("locale") === "pseudo";
const html = document.documentElement;
html.dataset.qsTheme = theme;
html.dir = rtl ? "rtl" : "ltr";
// Android pseudo-locale conventions: en-XA (accented, expanded) and en-XB (right-to-left).
html.lang = pseudo ? "en-XA" : rtl ? "en-XB" : "en";

const ACCENTS: Record<string, string> = { a: "à", b: "ƀ", c: "ç", d: "ð", e: "é", f: "ƒ", g: "ĝ", h: "ĥ", i: "î", j: "ĵ", k: "ķ", l: "ļ", m: "ɱ", n: "ñ", o: "ö", p: "þ", r: "ŕ", s: "š", t: "ţ", u: "û", w: "ŵ", y: "ý", z: "ž", A: "Å", C: "Ç", D: "Ð", E: "É", I: "Î", N: "Ñ", O: "Ö", S: "Š", U: "Û", Y: "Ý" };
/** Pseudo-localisation: accents every letter and pads by 40 percent, the usual worst case for European languages. */
export function t(text: string) {
  if (!pseudo) return text;
  const accented = text.replace(/[A-Za-z]/g, (c) => ACCENTS[c] ?? c);
  return `[${accented} ${"·".repeat(Math.max(1, Math.ceil(text.length * 0.4)))}]`;
}

type Row = { id: string; name: string; state: string; units: number };
const rows: Row[] = [
  { id: "r1", name: t("Fixture row Alpha"), state: t("Draft"), units: 12 },
  { id: "r2", name: t("Fixture row Beta"), state: t("In review"), units: 3 },
  { id: "r3", name: t("Fixture row Gamma"), state: t("Published"), units: 140 },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section className="ks-section" aria-labelledby={`${id}-h`} data-section={id}><Heading as="h2" variant="h3" id={`${id}-h`}>{title}</Heading><div className="ks-body">{children}</div></section>;
}

function App() {
  const [open, setOpen] = useState(false);
  const icons = Object.keys(ICONS) as IconName[];
  return (
    <ToastProvider>
      <SkipLink>{t("Skip to content")}</SkipLink>
      <SiteHeader app="corporate" nav={[{ label: t("Platform"), href: "#platform", current: true }, { label: t("Shop"), href: "#shop" }, { label: t("Business"), href: "#business" }]}
        actions={<Button size="compact">{t("Create account")}</Button>} menuLabel={t("Menu")} />
      <main id="main" tabIndex={-1} className="ks-main">
        <Eyebrow>{t("QVS 4 candidate")}</Eyebrow>
        <Heading as="h1" variant="h1">{t("Kitchen sink")}</Heading>
        <Text variant="lead">{t("Every shared component on one page, with placeholder fixtures only.")}</Text>

        <Section id="brand" title={t("Brand")}>
          <div className="ks-row" data-test="symbols">
            <QuincestoneSymbol size={16} title="Set Stone 16" /><QuincestoneSymbol size={24} title="Set Stone 24" /><QuincestoneSymbol size={48} title="Set Stone 48" />
            <QuincestoneLockup height={24} /><QuincestoneLockup app="shop" height={24} />
          </div>
          <CapabilityMark capability="Edge" />
        </Section>

        <Section id="actions" title={t("Actions")}>
          <div className="ks-row">
            <Button>{t("Primary")}</Button><Button variant="secondary">{t("Secondary")}</Button><Button variant="tertiary">{t("Tertiary")}</Button>
            <Button variant="ghost">{t("Ghost")}</Button><Button variant="destructive">{t("Delete")}</Button><Button loading>{t("Saving")}</Button>
            <Button icon="plus">{t("Add item")}</Button><ButtonLink href="#forms" variant="secondary" iconEnd="arrow-right">{t("Continue")}</ButtonLink>
            <IconButton icon="more" label={t("More actions")} /><TextLink href="#data">{t("Read the data section")}</TextLink>
            <Tooltip content={t("Copies the reference")}><IconButton icon="copy" label={t("Copy reference")} /></Tooltip>
          </div>
        </Section>

        <Section id="forms" title={t("Forms")}>
          <div className="ks-grid">
            <Input label={t("Business name")} helpText={t("As registered")} />
            <Input label={t("Email")} type="email" error={t("Enter an email address")} defaultValue="fixture" />
            <SearchField label={t("Search")} shortcut="/" />
            <Select label={t("Country")} options={[{ value: "ie", label: t("Ireland") }, { value: "ng", label: t("Nigeria") }]} />
            <Textarea label={t("Notes")} optional />
            <Checkbox label={t("Send me a copy")} description={t("Sent to the address above")} />
            <RadioGroup legend={t("Delivery")} name="delivery" defaultValue="standard" options={[{ value: "standard", label: t("Standard") }, { value: "express", label: t("Express") }]} />
            <SegmentedControl legend={t("View")} name="view" defaultValue="grid" options={[{ value: "grid", label: t("Grid"), icon: "grid" }, { value: "list", label: t("List"), icon: "list" }]} />
            <div data-test="switch"><Switch label={t("Two-step verification")} description={t("Asks for a code at sign-in")} /></div>
          </div>
        </Section>

        <Section id="navigation" title={t("Navigation")}>
          <Breadcrumbs items={[{ label: t("Home"), href: "#" }, { label: t("Orders"), href: "#" }, { label: t("Fixture order") }]} />
          <div data-test="tabs"><Tabs label={t("Order views")} tabs={[{ label: t("Open"), count: 3, panel: <p>{t("Open panel")}</p> }, { label: t("Closed"), panel: <p>{t("Closed panel")}</p> }, { label: t("All"), panel: <p>{t("All panel")}</p> }]} /></div>
          <div data-test="menu" className="ks-row"><MenuButton label={t("Actions")} align="start" items={[{ label: t("Rename") }, { label: t("Duplicate") }, { label: t("Delete"), destructive: true }]} /></div>
          <Pagination page={2} pages={5} />
          <Stepper label={t("Launch checks")} steps={[{ label: t("Sample"), state: "complete" }, { label: t("Evidence"), state: "current" }, { label: t("Publish"), state: "upcoming" }]} />
        </Section>

        <Section id="data" title={t("Data")}>
          <div data-test="table"><DataTable<Row> caption={t("Fixture records")} selectable rows={rows} columns={[
            { key: "name", header: t("Name"), cell: (r) => r.name, sortValue: (r) => r.name, primary: true },
            { key: "state", header: t("State"), cell: (r) => <Status tone="neutral">{r.state}</Status> },
            { key: "units", header: t("Units"), cell: (r) => r.units, numeric: true, sortValue: (r) => r.units },
          ]} /></div>
          <StatGroup label={t("Fixture statistics")}><Stat label={t("Open items")} value="3" context={t("Fixture value")} /><Stat label={t("Units")} value="155" unit={t("units")} /></StatGroup>
          <DescriptionList columns={2} items={[{ term: t("Reference"), detail: "QS-FIXTURE-001" }, { term: t("Owner"), detail: t("Fixture operator") }]} />
          <Price minor={129900} currency="EUR" compareAtMinor={149900} />
          <Timeline events={[{ id: "e1", title: t("Draft created"), time: "2026-01-01T09:00:00Z", tone: "neutral" }, { id: "e2", title: t("Sent for review"), time: "2026-01-02T09:00:00Z", tone: "accent" }]} />
        </Section>

        <Section id="feedback" title={t("Feedback")}>
          <Banner tone="info" title={t("Fixture notice")}>{t("Informational banner.")}</Banner>
          <Banner tone="warning" title={t("Check before publishing")}>{t("Warnings are announced.")}</Banner>
          <div className="ks-row"><Status tone="success">{t("Verified")}</Status><Status tone="warning">{t("Pending")}</Status><Status tone="error">{t("Blocked")}</Status><Tag>{t("Fixture tag")}</Tag><Spinner /></div>
          <ProgressBar value={40} label={t("Upload progress")} />
          <Toast>{t("Saved")}</Toast>
          <StateMessage kind="empty" title={t("No orders yet")} action={<Button variant="secondary">{t("Browse products")}</Button>}>{t("Orders appear here after checkout.")}</StateMessage>
          <div className="ks-row"><Button data-test="open-dialog" onClick={() => setOpen(true)}>{t("Open dialog")}</Button></div>
          <Dialog open={open} onClose={() => setOpen(false)} title={t("Withdraw offer?")} description={t("The counterparty is told immediately.")}
            footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{t("Cancel")}</Button><Button variant="destructive" onClick={() => setOpen(false)}>{t("Withdraw")}</Button></>}>
            <Input label={t("Reason")} />
          </Dialog>
        </Section>

        <Section id="commerce" title={t("Commerce")}>
          <div className="ks-cards">
            <ProductCard href="#" name={t("Fixture product")} purpose={t("Placeholder purpose line")} priceMinor={4500} currency="EUR" mediaLabel={t("Fixture image")} />
            <MediaFrame ratio="3:2" label={t("Conceptual image")} caption={t("Placeholder, no photography")} />
          </div>
          <div className="ks-row"><QuantityStepper label={t("Quantity")} value={1} /></div>
        </Section>

        <Section id="icons" title={t("Icons")}>
          <ul className="ks-icons" aria-label={t("Icon set")}>{icons.map((name) => <li key={name}><Icon name={name} size={24} decorative /><span>{name}</span></li>)}</ul>
        </Section>
        <Divider />
      </main>
    </ToastProvider>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
