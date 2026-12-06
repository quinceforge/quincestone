import { createClient } from "@/lib/supabase/server";

function config(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Deals persistence is not configured.");return {url,key};}
// The proxy refreshes and verifies the session with Supabase Auth on every
// request; @supabase/ssr reassembles chunked cookies. PostgREST verifies the JWT.
export async function accessToken(){try{const supabase=await createClient();const {data}=await supabase.auth.getSession();return data.session?.access_token??null;}catch{return null;}}
async function authHeaders(){const {key}=config();const token=await accessToken();if(!token)throw new Error("Authentication required.");return {apikey:key,Authorization:`Bearer ${token}`};}
export async function rest(path:string){const {url}=config();return fetch(`${url}/rest/v1/${path}`,{headers:await authHeaders(),cache:"no-store"});}
export async function rpc<T>(name:string,body:unknown):Promise<T>{const {url}=config();const response=await fetch(`${url}/rest/v1/rpc/${name}`,{method:"POST",headers:{...(await authHeaders()),"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});if(!response.ok){const detail=await response.text();throw new Error(`Deal Graph write failed (${response.status})${detail?`: ${detail.slice(0,240)}`:"."}`);}return await response.json() as T;}
