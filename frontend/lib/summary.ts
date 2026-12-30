import type {RecordItem} from "./api";
export function periodStart(today:Date,period:string){
 const d=new Date(today.getFullYear(),today.getMonth(),today.getDate());
 if(period==="year")d.setMonth(0,1);else if(period==="month")d.setDate(1);else d.setDate(d.getDate()-(d.getDay()+6)%7);
 return localDate(d)
}
export function localDate(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export function report(rows:RecordItem[],period:string,today:Date){
 const start=periodStart(today,period),end=localDate(today);
 const items=rows.filter(r=>r.day>=start&&r.day<=end);
 const finished=items.filter(r=>r.status==="completed");
 const currencies:Record<string,number>={};
 for(const r of items.filter(r=>r.kind==="expense")){
 const amount=Number(r.details.amount);if(!Number.isFinite(amount))continue;
 const currency=String(r.details.currency||"INR").toUpperCase();
 currencies[currency]=(currencies[currency]||0)+amount
 }
 return {items,finished,currencies,start,end}
}