import { AppShell, Avatar, Button, DataTable, Icon, IconButton, PageHeader, SearchField, Stat, StatGroup, Status, EcosystemSwitcher, type Column, type Tone } from "../../engineering/packages/ui/src";
import { Illustrative, destinations } from "./common";

type Esc = { id: string; ref: string; subject: string; policy: string; state: string; tone: Tone; age: string; owner: string };
const rows: Esc[] = [
  { id: "1", ref: "ESC-0001", subject: "Refund above policy limit", policy: "Refunds", state: "Human review", tone: "warning", age: "2 h", owner: "Unassigned" },
  { id: "2", ref: "ESC-0002", subject: "Delivery address changed after dispatch", policy: "Fulfilment", state: "In review", tone: "info", age: "5 h", owner: "Full Name" },
  { id: "3", ref: "ESC-0003", subject: "Duplicate charge reported", policy: "Payments", state: "Blocked", tone: "error", age: "1 d", owner: "Full Name" },
  { id: "4", ref: "ESC-0004", subject: "Warranty claim outside window", policy: "Returns", state: "Resolved", tone: "success", age: "2 d", owner: "Full Name" },
];
const columns: Column<Esc>[] = [
  { key: "ref", header: "Reference", cell: (r) => <span className="mono">{r.ref}</span>, sortValue: (r) => r.ref, width: "120px", hideBelow: "lg" },
  { key: "subject", header: "Escalation", cell: (r) => r.subject, primary: true, sortValue: (r) => r.subject },
  { key: "policy", header: "Policy", cell: (r) => r.policy, hideBelow: "lg" },
  { key: "state", header: "State", cell: (r) => <Status tone={r.tone}>{r.state}</Status>, sortValue: (r) => r.state },
  { key: "age", header: "Age", cell: (r) => r.age, numeric: true, sortValue: (r) => r.age },
  { key: "owner", header: "Owner", cell: (r) => r.owner, hideBelow: "md" },
];

export default function BusinessOS() {
  return (
    <AppShell app="business-os"
      groups={[
        { label: "Operate", items: [
          { label: "Command Center", href: "/dashboard", icon: "chart", current: true },
          { label: "Interactions", href: "/interactions", icon: "inbox" },
          { label: "Traces", href: "/traces", icon: "list" },
          { label: "Escalations", href: "/escalations", icon: "flag", badge: "3" },
          { label: "Operational signals", href: "/signals", icon: "signal" },
        ] },
        { label: "Govern", items: [
          { label: "Knowledge", href: "/knowledge", icon: "document" },
          { label: "Policies", href: "/policies", icon: "policy" },
          { label: "Workflows", href: "/workflows", icon: "workflow" },
        ] },
        { label: "Platform", items: [
          { label: "Integrations", href: "/integrations", icon: "integration" },
          { label: "Settings", href: "/settings", icon: "sliders" },
        ] },
      ]}
      context={<button type="button" className="context-switch"><Avatar name="Workspace A" size={24} />Workspace A<Icon name="chevron-down" size={16} decorative /></button>}
      topActions={<><div className="top-search"><SearchField label="Search workspace" shortcut="/" /></div><EcosystemSwitcher current="business-os" destinations={destinations} /><IconButton icon="bell" label="Notifications" /><Avatar name="Full Name" /></>}>
      <Illustrative />
      <div className="page">
        <PageHeader title="Command Center" meta={<>Workspace A · Role: Admin · Data as of 09:00</>}
          actions={<><Button variant="secondary" icon="download">Export</Button><Button icon="plus">New workflow</Button></>} />
        <div className="mt-8">
          <StatGroup label="Workspace summary">
            <Stat label="Open escalations" value="3" context="Counted from rows below" />
            <Stat label="Awaiting human review" value="1" context="Counted from rows below" />
            <Stat label="Policies referenced" value="4" context="Counted from rows below" />
            <Stat label="Workflow runs today" value="Not connected" context="No workflow source yet" />
          </StatGroup>
        </div>
        <div className="split">
          <section aria-labelledby="esc">
            <h2 id="esc" className="panel-title">Escalations<a href="/escalations">View all</a></h2>
            <DataTable caption="Escalations" columns={columns} rows={rows} selectable rowHref={(r) => `/escalations/${r.ref}`} />
          </section>
          <div className="aside">
            <section aria-labelledby="hr">
              <h2 id="hr" className="panel-title">Human review</h2>
              <div className="recommendation">
                <p><strong>ESC-0001</strong>{" "}Refund above policy limit</p>
                <p className="muted">Edge recommends: route to the Refunds workflow with manager approval.</p>
                <div className="actions"><Button size="compact">Approve route</Button><Button size="compact" variant="secondary">Decline</Button></div>
              </div>
              <p className="authority mt-3"><Icon name="shield-check" size={16} decorative /><span>Edge recommends only. Approval needs the Refunds approver role in this workspace and is recorded in the audit log.</span></p>
            </section>
            <section aria-labelledby="sig">
              <h2 id="sig" className="panel-title">Operational signals<a href="/signals">All</a></h2>
              <ul className="list-rows">
                <li><span>Response time above target<small>Interactions</small></span><Status tone="warning" subtle>Watch</Status></li>
                <li><span>Workflow failures<small>Workflows</small></span><Status tone="success" subtle>Normal</Status></li>
                <li><span>Payments integration<small>Integrations</small></span><Status tone="neutral" subtle>Not connected</Status></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
