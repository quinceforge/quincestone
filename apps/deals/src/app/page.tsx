import Link from "next/link";

const capabilities = [
  ["Requirements", "Specify quantities, delivery dates and the destination."],
  ["Offers", "Compare the latest terms with earlier versions before responding."],
  ["Approvals", "Record who needs to decide and what remains open."],
  ["Agreement", "Review the accepted offer separately from payment and fulfilment."],
];
export default function HomePage() {
  return <main>
    <section className="hero shell">
      <div className="eyebrow"><span className="signal"/> QUINCESTONE DEALS</div>
      <h1>Bring your next deal<br/>into focus.</h1>
      <p className="hero-copy">Set out your requirements, negotiate terms and keep a record of each decision.</p>
      <div className="hero-actions"><Link className="button button-primary" href="/new">Create a deal</Link><Link className="button button-secondary" href="/deals">Open workspace</Link></div>
      <div className="truth-bar"><strong>Before you begin</strong><span>Sign in to save to your portfolio. Accepting an offer does not collect payment or place a supplier order.</span></div>
    </section>
    <section className="shell operating-model" id="product"><div className="section-kicker">Negotiated commerce</div><h2>From a requirement to agreed terms.</h2><p className="lead">Keep requirements, versions and approvals together.</p><div className="capability-grid">{capabilities.map(([title,copy])=><article key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
    <section className="shell workspace-preview"><div><div className="section-kicker">Operational surfaces</div><h2>Work from what requires action.</h2></div><div className="surface-links"><Link href="/deals"><strong>Portfolio</strong><span>Open the deals you can access.</span></Link><Link href="/inbox"><strong>Decision inbox</strong><span>Action, waiting, approvals and expiry.</span></Link><Link href="/new"><strong>New deal</strong><span>Start with a non-binding draft.</span></Link></div></section>
  </main>;
}
