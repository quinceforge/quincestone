import { Link } from "react-router-dom";
import { editorial, preparation } from "../corporate-editorial";
import { searchDestinations } from "../corporate-directory";

export function CorporateEditorial({page}:{page:string}) {
  const data=editorial[page];
  const guide=preparation[page];
  if(!data||!guide)return null;
  const company=page==="research"||page==="careers";
  const industry=page.startsWith("industries");
  const lifecycle=["platform","discover","build","operate","scale","process"].includes(page);
  const conversion = company ? {to:"/contact",label:"Contact Quincestone"} : industry ? {to:"/assessment",label:"Discuss your business needs"} : {to:"/apply",label:"Request an implementation review"};
  const next=searchDestinations.find(item=>item.to===guide.next);
  return <section className={`qs015-editorial qs015-practical-brief qs015-brief--${company?"company":industry?"industry":lifecycle?"lifecycle":"capability"}`} aria-label="Practical context">
    <div className="qs015-editorial-grid">
      <div><h2>{data.heading}</h2><p className="qs015-scenario-label">{company?"Our approach":industry?"Illustrative industry context":"Illustrative scenario"}</p><p>{data.scenario}</p></div>
      <div><h3>{company?"What to explore":industry?"Information to establish":"What to establish"}</h3><ul className="qs015-editorial-list">{data.outputs.map(output=><li key={output}>{output}</li>)}</ul></div>
    </div>
    <div className="qs015-decision-guide"><div><h3>{guide.question}</h3><p>{guide.context}</p></div>{next&&<Link className="text-link" to={next.to}>{next.label} →</Link>}</div>
    <nav className="qs015-related" aria-label="Related pages"><span>Continue exploring</span>{data.related.filter(to=>to!==guide.next).map(to=><Link key={to} to={to}>{searchDestinations.find(item=>item.to===to)?.label??to} →</Link>)}</nav>
    {guide.next!==conversion.to && <div className="qs043-editorial-next"><Link className="button" to={conversion.to}>{conversion.label}</Link>{!company&&<p>Share your requirements for review before any implementation or commercial commitment.</p>}</div>}
  </section>;
}
