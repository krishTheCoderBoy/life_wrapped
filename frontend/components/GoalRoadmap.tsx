import type {RecordItem} from "@/lib/api";
import Link from "next/link";
export default function GoalRoadmap({rows,all}:{rows:RecordItem[];all:RecordItem[]}){
 return <section><h2>Goal roadmap</h2><ol className="roadmap">{rows.slice().sort((a,b)=>a.day.localeCompare(b.day)).map(r=>{const linked=all.filter(t=>t.details.link_goal===r.id);return <li key={r.id}><time>{r.day}</time><h3>{r.title}</h3><p>{String(r.details.milestone||"")}</p>{linked.map(t=><Link key={t.id} href={"/module/"+t.kind+"?entry="+t.id}>{t.title} · {t.status.replace("_"," ")}</Link>)}</li>})}</ol></section>
}