import { Link } from "react-router-dom";
import { editorial } from "../corporate-editorial";
import { publicDestinations, searchDestinations } from "../corporate-directory";
export function CorporateEditorial({page}:{page:string}) {
  const data=editorial[page];
  if(!data)return null;
  return <section className="qs015-editorial" aria-label="Practical context"><div className="qs015-editorial-grid"><div><h2>{data.heading}</h2><p>{data.scenario}</p></div><div><h3>What to establish</h3><ul className="qs015-editorial-list">{data.outputs.map(output=><li key={output}>{output}</li>)}</ul></div></div>
    <div className="qs015-related" aria-label="Related pages">{data.related.map(to=><Link key={to} to={to}>{[...publicDestinations,...searchDestinations].find(item=>item.to===to)?.label??to} →</Link>)}</div></section>;
}
