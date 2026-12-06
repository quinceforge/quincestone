import { AppShell, Avatar, Button, DataTable, Icon, PageHeader, Status, Tabs, Timeline, FilterBar, SearchField, Select, type Column, type Tone } from "../../engineering/packages/ui/src";
import { Illustrative } from "./common";

type Assessment = { id: string; ref: string; subject: string; policy: "allowed" | "requires_human" | "blocked"; state: string; tone: Tone; submitted: string };
const policy: Record<Assessment["policy"], [string, Tone]> = { allowed: ["Allowed", "success"], requires_human: ["Requires human", "warning"], blocked: ["Blocked", "error"] };
const rows: Assessment[] = [
  { id: "1", ref: "EA-0001", subject: "Listing copy for Placeholder product A", policy: "requires_human", state: "Human review", tone: "warning", submitted: "Placeholder" },
  { id: "2", ref: "EA-0002", subject: "Price change proposal, Drive", policy: "requires_human", state: "Human review", tone: "warning", submitted: "Placeholder" },
  { id: "3", ref: "EA-0003", subject: "Supplier media set", policy: "blocked", state: "Changes requested", tone: "error", submitted: "Placeholder" },
  { id: "4", ref: "EA-0004", subject: "Returns wording update", policy: "allowed", state: "Approved", tone: "success", submitted: "Placeholder" },
];
const columns: Column<Assessment>[] = [
  { key: "ref", header: "Reference", cell: (r) => <span className="mono">{r.ref}</span>, width: "120px", sortValue: (r) => r.ref, hideBelow: "md" },
  { key: "subject", header: "Assessment", cell: (r) => r.subject, primary: true, sortValue: (r) => r.subject },
  { key: "policy", header: "Policy", cell: (r) => <Status tone={policy[r.policy][1]} subtle>{policy[r.policy][0]}</Status> },
  { key: "state", header: "State", cell: (r) => <Status tone={r.tone}>{r.state}</Status>, sortValue: (r) => r.state },
  { key: "submitted", header: "Submitted", cell: (r) => r.submitted, hideBelow: "lg" },
];
const gates: Array<[string, string, Tone]> = [
  ["exact_sku_verified", "Passed", "success"], ["sample_status", "Passed", "success"], ["quality_result", "Passed", "success"],
  ["functional_result", "Pending", "pending"], ["packaging_result", "Pending", "pending"], ["economics_approval", "Not started", "neutral"],
  ["media_verification", "Failed", "error"], ["price_approval", "Not started", "neutral"],
];

export default function Admin() {
  return (
    <AppShell app="admin"
      environment={<><Icon name="lock" size={16} decorative /><strong>Production</strong><span>Platform operator session. Every action is audited.</span></>}
      groups={[{ items: [
        { label: "Overview", href: "/", icon: "home" },
        { label: "Edge assessments", href: "/assessments", icon: "review", current: true, badge: "2" },
        { label: "Implementation proposals", href: "/proposals", icon: "document" },
        { label: "Commerce", href: "/commerce", icon: "bag" },
        { label: "Media review", href: "/media", icon: "eye" },
      ] }]}
      context={<span className="muted">Quincestone Admin</span>}
      topActions={<><Status tone="accent" subtle>Operator</Status><Avatar name="Full Name" /></>}>
      <Illustrative />
      <div className="page">
        <PageHeader title="Edge assessments" meta={<>Recommendations from Edge awaiting a platform decision</>} />
        <div className="mt-6">
          <Tabs label="Assessment state" tabs={[{ label: "Human review", count: 2 }, { label: "In review", count: 0 }, { label: "Approved", count: 1 }, { label: "Changes requested", count: 1 }, { label: "Rejected", count: 0 }]} />
        </div>
        <div className="split">
          <section aria-labelledby="queue">
            <h2 id="queue" className="qs-visually-hidden">Queue</h2>
            <DataTable caption="Edge assessments" columns={columns} rows={rows} density="compact" rowHref={(r) => `/assessments/${r.ref}`}
              toolbar={<FilterBar><SearchField label="Filter assessments" /><Select aria-label="Policy" options={[{ value: "", label: "Any policy" }, { value: "requires_human", label: "Requires human" }]} /></FilterBar>} />
          </section>
          <div className="aside">
            <section aria-labelledby="gates">
              <h2 id="gates" className="panel-title">Launch gates<span className="qs-text--small muted">Placeholder product A</span></h2>
              <ul className="gates">{gates.map(([g, s, t]) => <li key={g}><code className="mono">{g}</code><Status tone={t} subtle>{s}</Status></li>)}</ul>
              <div className="actions mt-4"><Button size="compact" disabled>Approve launch</Button><Button size="compact" variant="secondary">Request changes</Button></div>
              <p className="authority mt-3"><Icon name="lock" size={16} decorative /><span>Launch stays disabled until every gate passes.</span></p>
            </section>
            <section aria-labelledby="audit">
              <h2 id="audit" className="panel-title">Audit log</h2>
              <Timeline events={[
                { id: "a3", title: "Media verification failed", actor: "Operator, Full Name", time: "Placeholder", tone: "error" },
                { id: "a2", title: "Quality result recorded", actor: "Operator, Full Name", time: "Placeholder", tone: "success" },
                { id: "a1", title: "Assessment EA-0001 created", actor: "Edge", time: "Placeholder" },
              ]} />
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
