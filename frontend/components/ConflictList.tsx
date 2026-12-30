import type {RecordItem} from "@/lib/api";
export function conflicts(rows:RecordItem[]){
 const periods=rows.filter(r=>/^\d{2}:\d{2}$/.test(String(r.details.time))&&r.status!=="completed").map(r=>{const [h,m]=String(r.details.time).split(":").map(Number);return {r,start:h*60+m,end:h*60+m+(Number(r.details.duration)||30)}}).sort((a,b)=>a.r.day.localeCompare(b.r.day)||a.start-b.start);
 const pairs:{first:RecordItem;second:RecordItem}[]=[];
 for(let i=0;i<periods.length;i++){const a=periods[i];for(let j=i+1;j<periods.length;j++){const b=periods[j];if(a.r.day!==b.r.day||b.start>=a.end)break;pairs.push({first:a.r,second:b.r})}}
 return pairs
}
export default function ConflictList({rows}:{rows:RecordItem[]}){
 const pairs=conflicts(rows);if(!pairs.length)return null;
 return <section><h2>Overlapping activities</h2>{pairs.slice(0,15).map(({first,second})=><p key={first.id+second.id}>{first.day} · {first.title} and {second.title}</p>)}</section>
}