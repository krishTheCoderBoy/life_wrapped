"use client";
import {useEffect,useState} from "react";
import YearStory from "@/components/YearStory";
import Link from "next/link";
import {api,RecordItem} from "@/lib/api";
import {report} from "@/lib/summary";
import {modules} from "@/lib/modules";
import {motion,MotionConfig} from "framer-motion";
export default function Wrapped(){
 const [rows,setRows]=useState<RecordItem[]|null>(null),[period,setPeriod]=useState("week"),[error,setError]=useState("");
 useEffect(()=>{api<RecordItem[]>("entries").then(setRows).catch(e=>setError(e.message))},[]);
 const r=rows&&report(rows,period,new Date());
 return <MotionConfig reducedMotion="user"><main className="editor"><header><Link href="/">← Daily landscape</Link></header><h1>Life Wrapped</h1><div className="toolbar">{["week","month","year"].map(p=><button aria-pressed={period===p} key={p} onClick={()=>setPeriod(p)}>{p}</button>)}</div>{error&&<p role="alert">{error}</p>}{r&&<motion.section key={period} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}}>{period==="year"&&<YearStory rows={r.items}/>}<small>{r.start} — {r.end}</small><h2>{r.finished.length} completed</h2><p>{r.items.length} entries dated in this period.</p>{modules.filter(m=>r.items.some(i=>i.kind===m.kind)).map(m=><article key={m.kind}><Link href={"/module/"+m.kind}>{m.name}</Link><span>{r.finished.filter(i=>i.kind===m.kind).length} of {r.items.filter(i=>i.kind===m.kind).length} completed</span></article>)}{Object.entries(r.currencies).map(([currency,total])=><p key={currency}>Recorded spending · {currency} {total.toLocaleString(undefined,{maximumFractionDigits:2})}</p>)}{r.finished.length>0&&<section><h2>Highlights</h2>{r.finished.slice().sort((a,b)=>b.day.localeCompare(a.day)).slice(0,5).map(i=><article key={i.id}><span>{i.title}</span><time>{i.day}</time></article>)}</section>}</motion.section>}</main></MotionConfig>
}