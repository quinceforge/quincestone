const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validMediaId(id:string){return uuid.test(id);}
export function publicMediaPath(row:{id:string;product_id:string;storage_path:unknown},id:string):string|null {
  if(row.id!==id||!uuid.test(id)||!uuid.test(row.product_id)||typeof row.storage_path!=="string")return null;
  return ["jpg","png","webp","avif"].some(ext=>row.storage_path===`private/${row.product_id}/${id}.${ext}`)?row.storage_path:null;
}
export function safeImageMime(mime:string){return ["image/jpeg","image/png","image/webp","image/avif"].includes(mime);}
