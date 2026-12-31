import {requirePlatformRole} from "@/lib/platform-authority";
import {createCommerceAuthorityClient} from "@/lib/commerce";
import {isPrivateMediaPath,PRIVATE_MEDIA_BUCKET,uuidPattern,imageExtensions} from "@/lib/private-media";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  try{await requirePlatformRole("operator");}catch{return new Response(null,{status:404});}
  const {id}=await params;if(!uuidPattern.test(id))return new Response(null,{status:404});
  try{
    const db=createCommerceAuthorityClient();
    const {data,error}=await db.from("commerce_product_media").select("id,product_id,storage_path").eq("id",id).maybeSingle();
    if(error||!data||!isPrivateMediaPath(data.storage_path,data.product_id,id))return new Response(null,{status:404});
    const object=await db.storage.from(PRIVATE_MEDIA_BUCKET).download(data.storage_path);
    if(object.error||!object.data||!Object.hasOwn(imageExtensions,object.data.type))return new Response(null,{status:404});
    return new Response(object.data,{headers:{"Content-Type":object.data.type,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return new Response(null,{status:503});}
}
