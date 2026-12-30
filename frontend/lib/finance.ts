import type {RecordItem} from "./api";
export const financeKinds=["expense","income","budget","bill","saving","subscription"];
export const moneyFields:Record<string,string[]>={
 expense:["Amount","Currency","Category","Notes"],income:["Amount","Currency","Category","Notes"],
 budget:["Amount","Currency","Category","Notes"],bill:["Amount","Currency","Category","Notes"],
 saving:["Amount","Target","Currency","Notes"],subscription:["Amount","Currency","Frequency","Notes"]
};
export function financeReport(rows:RecordItem[],month:string){
 const groups=new Map<string,{income:number;expense:number;budget:number;saving:number}>();
 for(const r of rows){if(r.day.slice(0,7)!==month)continue;const currency=String(r.details.currency||"INR").toUpperCase(),g=groups.get(currency)||{income:0,expense:0,budget:0,saving:0};if(r.kind==="income"||r.kind==="expense"||r.kind==="budget"||r.kind==="saving"){g[r.kind]+=Number(r.details.amount)||0;groups.set(currency,g)}}
 return [...groups.entries()]
}