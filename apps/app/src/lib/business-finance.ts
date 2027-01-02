import { getAuthorizedBusinessBySlug } from "@/lib/account-businesses";
import { createClient } from "@/lib/supabase/server";
export const financeEnabled=()=>process.env.QUINCESTONE_BUSINESS_FINANCE_ENABLED==="true";
export const financeCurrencies=["USD","NGN","GBP","EUR"] as const;
export const expenseCategories=["supplier","labour","software","travel","marketing","overhead","other"] as const;
export function money(minor:string|number|null,currency:string){
 if(minor===null)return "Not recorded";
 const raw=String(minor);if(!/^-?\d+$/.test(raw))return "Unavailable";
 const n=BigInt(raw);if(!(financeCurrencies as readonly string[]).includes(currency))return `${currency} ${n.toLocaleString("en-US")} minor units`;
 const abs=n<0n?-n:n;return `${n<0n?"−":""}${currency} ${(abs/100n).toLocaleString("en-US")}.${String(abs%100n).padStart(2,"0")}`;
}
export function parseFinanceAmount(raw:string){
 if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw))throw Error("Invalid amount.");
 const [major,fraction=""]=raw.split(".");const amount=Number(major)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(amount)||amount>999999999999)throw Error("Amount limit exceeded.");
 return amount;
}
type CurrencyTotal={currency:string;pipeline_minor:string;accepted_minor:string;draft_invoice_minor:string;approved_expense_minor:string;recorded_paid_minor:string;approved_unsettled_minor:string;budget_minor:string};
type ProjectCost={id:string;title:string;currency:string;budget_version:number|null;budget_minor:string|null;approved_expense_minor:string};
type PlanningMonth={currency:string;month:string;draft_inflow_minor:string;approved_outflow_minor:string};
type CustomerHistory={id:string;full_name:string;currency:string;opportunities:number;open_pipeline_minor:string;linked_accepted_minor:string};
export type FinanceReport={currency_totals:CurrencyTotal[];project_costs:ProjectCost[];planning_months:PlanningMonth[];customer_history:CustomerHistory[];pending_reviews:number;overdue_approved:number;live_revenue_available:false};
export type Expense={id:string;project_id:string|null;title:string;category:string;currency:string;amount_minor:number;incurred_on:string;due_on:string|null;evidence_reference:string;status:string;version:number;created_by:string;review_note:string|null;settlement_reference:string|null;settled_on:string|null;void_note:string|null};
type Failure={status:"denied"|"disabled"|"unavailable"};
export type FinanceContext=Failure|{status:"ready";workspaceName:string;actorId:string;requestScope:string;report:FinanceReport;expenses:Expense[];total:number;projects:{id:string;title:string;status:string}[]};
export async function getFinance(slug:string):Promise<FinanceContext>{
 if(!financeEnabled())return {status:"disabled"};
 const auth=await getAuthorizedBusinessBySlug(slug);if(!auth||!["owner","admin"].includes(auth.role))return {status:"denied"};
 const client=await createClient(),w=auth.workspace.id;
 const [report,expenses,projects]=await Promise.all([
  client.rpc("qs_finance_report",{p_workspace_id:w}),
  client.from("business_expenses").select("id,project_id,title,category,currency,amount_minor,incurred_on,due_on,evidence_reference,status,version,created_by,review_note,settlement_reference,settled_on,void_note",{count:"exact"}).eq("workspace_id",w).order("created_at",{ascending:false}).limit(100),
  client.from("business_projects").select("id,title,status").eq("workspace_id",w).order("updated_at",{ascending:false}).limit(100)
 ]);
 if(report.error||expenses.error||projects.error||!report.data||!expenses.data||!projects.data||expenses.count===null)return {status:"unavailable"};
 const r=report.data as FinanceReport;
 if(!Array.isArray(r.currency_totals)||!Array.isArray(r.project_costs)||!Array.isArray(r.planning_months)||!Array.isArray(r.customer_history)||r.live_revenue_available!==false)return {status:"unavailable"};
 return {status:"ready",workspaceName:auth.workspace.name,actorId:auth.user.id,requestScope:`${auth.user.id}:${w}`,report:r,expenses:expenses.data,projects:projects.data,total:expenses.count};
}
