import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { applySeo } from "../seo";
import { readDemoTraces } from "../lib/intelligence/client";
import type { IntelligenceTrace } from "../lib/intelligence/contracts";

export function DemoOperations() {
  useEffect(() => applySeo({ title: "Quincestone Demo — Inspect governed decisions", description: "Inspect fictional demonstration traces and their policy and human-review boundaries.", path: "/demo/operations", noindex: true }), []);
  const [traces, setTraces] = useState<IntelligenceTrace[]>([]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  useEffect(() => { const items = readDemoTraces(); setTraces(items); setSelectedId(items[0]?.traceId ?? ""); }, []);
  const visible = useMemo(() => traces.filter((trace) => `${trace.traceId} ${trace.intent.primary} ${trace.workflow.name} ${trace.outcome.summary}`.toLowerCase().includes(query.toLowerCase())), [query, traces]);
  const selected = visible.find((trace) => trace.traceId === selectedId) ?? visible[0];
  return <section className="operations">
    <div className="demo-notice"><strong>Demonstration data only.</strong> Northstone Roofing is fictional. Session-only traces; no real customers or production actions.</div>
    <div className="demo-head"><div><p className="eyebrow">NORTHSTONE ROOFING / OPERATIONS</p><h1>Inspect the decisions Quincestone made.</h1><p className="lede">Inspect the proposed workflow, policy decisions and knowledge references. This is not a live business workspace.</p></div><div className="actions"><Link className="button secondary" to="/demo/experience">Run another interaction</Link><button className="button secondary" onClick={() => { sessionStorage.removeItem("quincestone-demo-traces"); setTraces([]); setSelectedId(""); }}>Clear demo traces</button></div></div>
    <div className="ops-metrics"><div><span>RUNTIME TRACES</span><strong>{traces.length}</strong></div><div><span>HUMAN REVIEW</span><strong>{traces.filter((t) => t.escalation.required).length}</strong></div><div><span>POLICY CONSTRAINTS</span><strong>{traces.filter((t) => t.policy.decisions.some((d) => d.result !== "allow")).length}</strong></div><div><span>ENVIRONMENT</span><strong>DEMO</strong></div></div>
    <div className="filters"><input aria-label="Search traces" placeholder="Search trace, intent, workflow…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    {traces.length === 0 ? <div className="demo-card"><h2>No runtime traces yet.</h2><p>Run a free-text interaction first. The resulting trace will appear here for inspection during this browser session.</p><Link className="button" to="/demo/experience">Run the demo →</Link></div> : visible.length === 0 ? <div className="demo-card" role="status"><h2>No matching traces.</h2><p>Try another search or clear the filter.</p><button className="button secondary" type="button" onClick={() => setQuery("")}>Clear search</button></div> : <div className="operations-grid">
      <div className="record-list"><div className="list-heading"><span>TRACE</span><span>WORKFLOW</span></div>{visible.map((trace) => <button key={trace.traceId} aria-pressed={selected?.traceId === trace.traceId} onClick={() => setSelectedId(trace.traceId)} className={selected?.traceId === trace.traceId ? "active" : ""}><span><strong>{trace.intent.primary}</strong><small>{trace.traceId} · {trace.outcome.status}</small></span><em>{trace.workflow.name}</em></button>)}</div>
      {selected && <aside className="drawer"><div className="drawer-head"><div><p className="eyebrow">TRACE {selected.traceId}</p><h2>{selected.intent.primary}</h2></div><span className="status-pill">{selected.outcome.status}</span></div>
        <dl><div><dt>Mode</dt><dd>{selected.mode} · {selected.tenant}</dd></div><div><dt>Confidence</dt><dd>{Math.round(selected.intent.confidence * 100)}%</dd></div><div><dt>Qualification</dt><dd>{selected.qualification.status}</dd></div><div><dt>Workflow</dt><dd>{selected.workflow.name}</dd></div><div><dt>Escalation</dt><dd>{selected.escalation.required ? `${selected.escalation.priority} / ${selected.escalation.reason}` : "Not required"}</dd></div><div><dt>Total runtime</dt><dd>{selected.timing.total} ms</dd></div></dl>
        <div className="drawer-section"><h3>Policy decisions</h3>{selected.policy.decisions.map((item) => <p key={item.id}><strong>{item.id}</strong><br />{item.explanation}</p>)}</div>
        <div className="drawer-section"><h3>Knowledge references</h3><ul>{selected.knowledge.matches.length ? selected.knowledge.matches.map((item) => <li key={item.id}>{item.title} · {item.fact}</li>) : <li>No additional knowledge match.</li>}</ul></div>
        <div className="drawer-section"><h3>Stage timing</h3><ol>{Object.entries(selected.timing).filter(([key]) => key !== "total").map(([key, value]) => <li key={key}>{key} — {value} ms</li>)}</ol></div>
        <div className="demo-notice"><strong>Boundary:</strong> the server runtime accepts only <code>mode=demo</code> and the Northstone demo tenant. It cannot call calendar, Stripe, messaging, CRM, webhook, or production workflow systems.</div>
      </aside>}
    </div>}
    <div className="qs043-editorial-next"><Link className="button" to="/assessment">Start an assessment</Link><p>Discuss the operating journey you want to improve, separately from this demonstration.</p></div>
  </section>;
}
