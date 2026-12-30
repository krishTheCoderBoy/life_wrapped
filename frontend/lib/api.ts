export type RecordItem = {id:string;kind:string;title:string;day:string;status:string;details:Record<string,unknown>};
export async function api<T>(path:string,method="GET",body?:unknown):Promise<T>{
  const response=await fetch("/api/"+path,{method,cache:"no-store",headers:{"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok) {const data=await response.json().catch(()=>({}));throw new Error(typeof data.detail==="string"?data.detail:"Request failed ("+response.status+")")}
  return response.json()
}