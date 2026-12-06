import { AppShell, Avatar, Button, DataTable, EcosystemSwitcher, Icon, IconButton, PageHeader, Select, Status, Stepper, Textarea, Input, Timeline, type Column, type Tone } from "../../engineering/packages/ui/src";
import { Illustrative, destinations } from "./common";

type TermState = "agreed" | "open" | "changed" | "blocked" | "requires_approval" | "not_specified";
type Term = { id: string; term: string; kind: string; ours: string; theirs: string; state: TermState };
const stateLabel: Record<TermState, [string, Tone]> = {
  agreed: ["Agreed", "success"], open: ["Open", "neutral"], changed: ["Changed", "info"],
  blocked: ["Blocked", "error"], requires_approval: ["Needs approval", "warning"], not_specified: ["Not specified", "neutral"],
};
const terms: Term[] = [
  { id: "1", term: "Unit price", kind: "Price", ours: "EUR 00.00", theirs: "EUR 00.00", state: "changed" },
  { id: "2", term: "Quantity", kind: "Quantity", ours: "000 units", theirs: "000 units", state: "agreed" },
  { id: "3", term: "Delivery", kind: "Delivery", ours: "Within 30 days", theirs: "Within 45 days", state: "open" },
  { id: "4", term: "Payment", kind: "Payment", ours: "Net 30", theirs: "Net 60", state: "requires_approval" },
  { id: "5", term: "Warranty", kind: "Warranty", ours: "12 months", theirs: "12 months", state: "agreed" },
  { id: "6", term: "Cancellation", kind: "Cancellation", ours: "Not specified", theirs: "Not specified", state: "not_specified" },
];
const columns: Column<Term>[] = [
  { key: "term", header: "Term", cell: (t) => t.term, primary: true },
  { key: "kind", header: "Kind", cell: (t) => t.kind, hideBelow: "lg" },
  { key: "ours", header: "Your position", cell: (t) => <span className="term-pos">{t.ours}</span> },
  { key: "theirs", header: "Counterparty", cell: (t) => <span className={t.state === "changed" ? "term-pos is-changed" : "term-pos"}>{t.theirs}</span> },
  { key: "state", header: "State", cell: (t) => <Status tone={stateLabel[t.state][1]}>{stateLabel[t.state][0]}</Status> },
];

export default function Deals() {
  return (
    <AppShell app="deals"
      groups={[{ items: [
        { label: "Deals", href: "/deals", icon: "agreement", current: true },
        { label: "Inbox", href: "/inbox", icon: "inbox", badge: "2" },
        { label: "Trust", href: "/security", icon: "shield" },
      ] }]}
      context={<button type="button" className="context-switch"><Avatar name="Workspace A" size={24} />Workspace A<Icon name="chevron-down" size={16} decorative /></button>}
      topActions={<><Button size="compact" icon="plus" className="hide-sm">Create deal</Button><EcosystemSwitcher current="deals" destinations={destinations} /><Avatar name="Full Name" /></>}>
      <Illustrative>Placeholder deal. Parties, amounts and dates are not real; figures shown as 00 are intentionally blank.</Illustrative>
      <div className="page">
        <PageHeader breadcrumbs={[{ label: "Deals", href: "/deals" }, { label: "QSD-0000" }]}
          eyebrow={<span className="mono">QSD-0000</span>} title="Supply agreement with Counterparty B"
          meta={<><Status tone="info">Negotiating</Status><span>Round 3 · Offer expires in 2 days</span></>}
          actions={<><Button variant="secondary" icon="exchange">Counteroffer</Button><Button icon="check">Accept offer</Button></>} />
        <div className="mt-6"><Stepper label="Deal progress" steps={[
          { label: "Draft", state: "complete" }, { label: "Proposed", state: "complete" }, { label: "Negotiating", state: "current", detail: "Round 3" },
          { label: "Internal review", state: "upcoming" }, { label: "Ready for agreement", state: "upcoming" }, { label: "Agreed", state: "upcoming" },
        ]} /></div>
        <div className="split">
          <div className="stack-6">
            <section aria-labelledby="terms">
              <h2 id="terms" className="panel-title">Term map<a href="#diff">Deal Diff</a></h2>
              <DataTable caption="Term map" columns={columns} rows={terms} />
            </section>
            <section aria-labelledby="counter">
              <h2 id="counter" className="panel-title">Counteroffer</h2>
              <form className="form-grid">
                <Select label="Term" options={terms.map((t) => ({ value: t.id, label: t.term }))} defaultValue="4" />
                <Input label="Proposed position" defaultValue="Net 45" helpText="Shown to the counterparty exactly as written." />
                <div className="full"><Textarea label="Note to counterparty" optional rows={3} /></div>
                <div className="full actions"><Button type="submit">Send counteroffer</Button><Button variant="ghost">Save draft</Button></div>
              </form>
            </section>
          </div>
          <div className="aside">
            <section aria-labelledby="hist">
              <h2 id="hist" className="panel-title">Offer history</h2>
              <Timeline events={[
                { id: "3", title: "Offer 3 received: price changed", actor: "Counterparty B", time: "Placeholder time", tone: "accent" },
                { id: "2", title: "Offer 2 sent", actor: "Full Name", time: "Placeholder time" },
                { id: "1", title: "Offer 1 superseded", actor: "Counterparty B", time: "Placeholder time" },
              ]} />
            </section>
            <section aria-labelledby="appr">
              <h2 id="appr" className="panel-title">Approval</h2>
              <p className="authority"><Icon name="shield-check" size={16} decorative /><span>Payment terms beyond Net 30 need approval from a workspace owner before this deal can move to agreement.</span></p>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
