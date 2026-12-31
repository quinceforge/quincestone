import { createClient } from "./server";
import { parseCommandError } from "./command-error";

function config(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Deals persistence is not configured.");return {url,key};}
export async function accessToken() {
  const { auth } = await createClient();
  const { data: { session }, error } = await auth.getSession();
  if (error || !session) return null;
  const verified = await auth.getUser(session.access_token);
  return verified.error || !verified.data.user ? null : session.access_token;
}
async function authHeaders(){const {key}=config();const token=await accessToken();if(!token)throw new Error("Authentication required.");return {apikey:key,Authorization:`Bearer ${token}`};}
export async function rest(path:string){const {url}=config();return fetch(`${url}/rest/v1/${path}`,{headers:await authHeaders(),redirect:"error",cache:"no-store"});}
export async function rpc<T>(name:string,body:unknown):Promise<T>{const {url}=config();const response=await fetch(`${url}/rest/v1/rpc/${name}`,{method:"POST",headers:{...(await authHeaders()),"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",cache:"no-store"});if(!response.ok)throw parseCommandError(response.status,await response.text());return await response.json() as T;}
