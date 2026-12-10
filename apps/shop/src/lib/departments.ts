export const departments = [
  {id:"drive",label:"Drive",headline:"Things that make movement better.",description:"Useful products for your vehicle, journeys and everyday mobility."},
  {id:"home",label:"Home",headline:"Things that earn their space.",description:"Considered essentials for where you live."},
  {id:"pet",label:"Pet",headline:"Things that make life with them better.",description:"Thoughtful products for life with your companions."},
  {id:"travel",label:"Travel",headline:"Things worth taking with you.",description:"Practical products for journeys near and far."},
  {id:"work",label:"Work",headline:"Tools that help you work better.",description:"Useful equipment for your working day."},
] as const;
export type Department = typeof departments[number]["id"];
export function normalizeDepartment(value:string):Department|undefined {
  const key=value==="companion"?"pet":value==="home-outdoor"?"home":value;
  return departments.find(d=>d.id===key)?.id;
}
export function departmentLabel(value:string) {
  return departments.find(d=>d.id===normalizeDepartment(value))?.label ?? "Unclassified";
}
export function matchesDepartment(value:string,filter?:string) {
  if(!filter||filter==="products")return true;
  const key=normalizeDepartment(filter);
  return key!==undefined&&normalizeDepartment(value)===key;
}
