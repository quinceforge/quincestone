type Env = Record<string,string|undefined>;
type Request = {method?:string;query?:Record<string,unknown>};
type Result = {status:number;body:Record<string,unknown>};
const error = (status:number,message:string):Result=>({status,body:{error:message}});
const unavailable = ()=>error(503,"Payment verification is not configured.");
const invalidProvider = ()=>error(502,"Payment status could not be verified.");

// Status only, never ownership, entitlement, checkout creation or a payment mutation.
// Require explicit environment/mode configuration before contacting a provider.
export async function handlePaymentStatus(req:Request,env:Env,transport:typeof fetch=fetch):Promise<Result> {
  if(req.method!=="GET")return error(405,"Method not allowed");
  const secret=env.STRIPE_SECRET_KEY,mode=env.QUINCESTONE_PAYMENT_STATUS_MODE;
  if(env.QUINCESTONE_PAYMENT_STATUS_ENABLED!=="true"||!secret||(mode!=="test"&&mode!=="live")||/^(?:sk|rk)_(test|live)_/.exec(secret)?.[1]!==mode)return unavailable();
  const sessionId=typeof req.query?.session_id==="string"?req.query.session_id:"";
  const match=/^cs_(test|live)_[a-zA-Z0-9]{10,200}$/.exec(sessionId);
  if(!match||match[1]!==mode)return error(400,"A valid checkout session is required.");
  try {
    const response=await transport("https://api.stripe.com/v1/checkout/sessions/"+encodeURIComponent(sessionId)+"?expand[]=line_items",{headers:{Authorization:"Bearer "+secret},redirect:"error",signal:globalThis.AbortSignal.timeout(8000)});
    if(!response.ok)return response.status===404?error(404,"Checkout session not found."):invalidProvider();
    const data:unknown=await response.json();
    if(!data||typeof data!=="object"||Array.isArray(data))return invalidProvider();
    const session=data as Record<string,unknown>;
    if(session.id!==sessionId||session.livemode!==(mode==="live")||typeof session.status!=="string"||!["open","complete","expired"].includes(session.status)||typeof session.payment_status!=="string"||!["paid","unpaid","no_payment_required"].includes(session.payment_status))return invalidProvider();
    // A paid Shop or Deals session cannot stand in for an assessment.
    const items = session.line_items as {has_more?: boolean; data?: {price?: {id?: string}; quantity?: number}[]} | undefined;
    const metadata = session.metadata as {assessment_reference?: string} | undefined;
    if (session.mode !== "payment" || typeof session.client_reference_id !== "string" ||
        !session.client_reference_id.trim() || metadata?.assessment_reference !== session.client_reference_id ||
        items?.has_more !== false || !Array.isArray(items.data) || items.data.length !== 1 ||
        items.data[0]?.price?.id !== "price_1U3dgMDkiDyuKOPPBLvnH3jh" || items.data[0]?.quantity !== 1) {
      return error(404,"Checkout session not found.");
    }
    // A zero-amount/no-payment-required session is not a paid commercial engagement.
    if(session.payment_status==="paid"&&session.status!=="complete")return invalidProvider();
    const paid=session.payment_status==="paid";
    return {status:200,body:{state:paid?"paid":session.status==="expired"?"expired":"processing",paid}};
  }catch{return invalidProvider();}
}

export default async function handler(req:Request,res:{setHeader:(name:string,value:string)=>void;status:(code:number)=>{json:(body:Record<string,unknown>)=>unknown}}) {
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  const reply=await handlePaymentStatus(req,process.env);
  return res.status(reply.status).json(reply.body);
}
