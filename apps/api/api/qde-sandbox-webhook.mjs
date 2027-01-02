import { reconcileSandbox,readBody,send } from "../src/qde-sandbox.mjs";
export const config={api:{bodyParser:false}};
export default async function handler(req,res){
  if(req.method!=="POST"){res.setHeader("allow","POST");return send(res,{status:405,body:{error:"method_not_allowed"}});}
  let payload;try{payload=await readBody(req);}catch{return send(res,{status:400,body:{error:"invalid_body"}});}
  return send(res,await reconcileSandbox({payload,signature:req.headers?.["stripe-signature"]}));
}
