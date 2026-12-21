import { cookies } from "next/headers";
import { DealCommandError, parseCommandError } from "./command-error";

function config(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Deals persistence is not configured.");return {url,key};}
export async function accessToken(){const store=await cookies();for(const cookie of store.getAll()){if(cookie.name.startsWith("sb-")&&cookie.name.endsWith("-auth-token")){try{const parsed=JSON.parse(cookie.value.startsWith("base64-")?Buffer.from(cookie.value.slice(7),"base64").toString():decodeURIComponent(cookie.value));if(Array.isArray(parsed)&&typeof parsed[0]==="string")return parsed[0];}catch{}}}return null;}
async function authHeaders(){const {key}=config();const token=await accessToken();if(!token)throw new DealCommandError(401);return {apikey:key,Authorization:`Bearer ${token}`};}
export async function rest(path:string){const {url}=config();return fetch(`${url}/rest/v1/${path}`,{headers:await authHeaders(),cache:"no-store"});}
export async function rpc<T>(name:string,body:unknown):Promise<T>{
  try {
    const {url}=config();
    const response=await fetch(`${url}/rest/v1/rpc/${name}`,{
      method:"POST",headers:{...(await authHeaders()),"Content-Type":"application/json"},
      body:JSON.stringify(body),cache:"no-store"
    });
    if(!response.ok)throw parseCommandError(response.status,await response.text());
    return await response.json() as T;
  } catch(error) {
    if(error instanceof DealCommandError)throw error;
    // Network, parsing and configuration failures may contain upstream details.
    throw new DealCommandError(503);
  }
}
