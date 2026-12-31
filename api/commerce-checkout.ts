// Corporate must not create Shop orders. Keep the legacy route fail-closed;
// checkout belongs to the separately qualified Shop application.
export default function handler(_req:unknown,res:{setHeader:(name:string,value:string)=>void;status:(code:number)=>{json:(body:Record<string,unknown>)=>unknown}}) {
  res.setHeader("Cache-Control","no-store");
  return res.status(503).json({error:"Commerce checkout is not available on the Corporate host."});
}
