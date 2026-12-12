import {createClient} from "@supabase/supabase-js";
import {publicMediaPath,safeImageMime,validMediaId} from "../../../../lib/catalog-media";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!validMediaId(id))return new Response(null,{status:404});
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,prk=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!prk||!serviceKey)return new Response(null,{status:503});
  try{
    // Anonymous RLS is the public visibility authority; never query the media
    // record with a privileged service key and then trust client state.
    const anonymous=createClient(url,prk,{auth:{persistSession:false}});
    const {data,error}=await anonymous.from("commerce_product_media").select("id,product_id,storage_path,commerce_products!inner(lifecycle_status,merchandising_status,publication_state)").eq("id",id).eq("rights_status","approved").eq("verification_status","verified").eq("publication_status","published").eq("publication_permission",true).eq("commerce_products.lifecycle_status","active").eq("commerce_products.merchandising_status","published").eq("commerce_products.publication_state","published").maybeSingle();
    if(error||!data)return new Response(null,{status:404});
    const path=publicMediaPath(data,id);if(!path)return new Response(null,{status:404});
    const service=createClient(url,serviceKey,{auth:{persistSession:false}});
    const object=await service.storage.from("commerce-product-media-private").download(path);
    if(object.error||!object.data||!safeImageMime(object.data.type))return new Response(null,{status:404});
    return new Response(object.data,{headers:{"Content-Type":object.data.type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return new Response(null,{status:503});}
}
