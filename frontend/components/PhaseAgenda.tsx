import Link from "next/link";
import {RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
export default function PhaseAgenda({rows,phase}:{rows:RecordItem[];phase:number}){
 const today=localDate(new Date()),daily=rows.filter(r=>r.day===today);
 const items=phase===0?daily.filter(r=>r.kind==="habit"):phase===1?daily.filter(r=>r.kind==="event").sort((a,b)=>String(a.details.time||"").localeCompare(String(b.details.time||""))):phase===2?daily.filter(r=>r.status==="completed"):daily.filter(r=>r.kind==="journal");
 const kind=["habit","event","task","journal"][phase];
 return <section className="phase-agenda"><h2>{["Morning routine","Today’s schedule","Today’s achievements","Evening reflection"][phase]}</h2>{items.length?items.slice(0,4).map(r=><p key={r.id}>{String(r.details.time||"")} {r.title}</p>):<p>{["No habits scheduled today.","Your calendar is clear today.","Completed activities will appear here.","Your journal is ready for today’s reflection."][phase]}</p>}<Link href={"/module/"+kind}>{["Open habits","Open calendar","Review tasks","Open journal"][phase]} ↗</Link></section>
}