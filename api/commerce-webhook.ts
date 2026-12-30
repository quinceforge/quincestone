// Never acknowledge or forward legacy commercial events on the Corporate host.
// Provider destination reconciliation is a separately authorized release action.
export const config={api:{bodyParser:false}};
export default function handler(_req:unknown,res:{setHeader:(name:string,value:string)=>void;status:(code:number)=>{json:(body:Record<string,unknown>)=>unknown}}) {
  res.setHeader("Cache-Control","no-store");
  return res.status(503).json({error:"Commerce event processing is not available on the Corporate host."});
}
