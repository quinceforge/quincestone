export const PRIVATE_MEDIA_BUCKET="commerce-product-media-private";
export const MAX_MEDIA_FILES = 12;
export const MAX_MEDIA_BYTES=8*1024*1024;
export const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const imageExtensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
export function matchesImageHeader(bytes:Uint8Array,mime:string) {
  const ascii=(start:number,end:number)=>String.fromCharCode(...bytes.slice(start,end));
  if(mime==="image/jpeg")return bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(mime==="image/png")return [137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value);
  if(mime==="image/webp")return ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP";
  if (mime === "image/avif" && bytes.length >= 16 && ascii(4, 8) === "ftyp") {
    const box = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const size = box.getUint32(0);
    const brandOffset = size === 1 ? 16 : 8;
    if (bytes.length < brandOffset + 8) return false;
    const boxEnd = size === 1 ? Number(box.getBigUint64(8)) : size || bytes.length;
    if (boxEnd > bytes.length || boxEnd < brandOffset + 8) return false;

    if (["avif", "avis"].includes(ascii(brandOffset, brandOffset + 4))) return true;
    for (let offset = brandOffset + 8; offset + 4 <= boxEnd; offset += 4) {
      if (["avif", "avis"].includes(ascii(offset, offset + 4))) return true;
    }
  }
  return false;
}
export function isPrivateMediaPath(path:unknown,product:string,id:string):path is string {
  return typeof path==="string"&&uuidPattern.test(product)&&uuidPattern.test(id)&&["jpg","png","webp","avif"].some(ext=>path===`private/${product}/${id}.${ext}`);
}
