"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {api,RecordItem} from "@/lib/api";
import {modules} from "@/lib/modules";
import {localDate} from "@/lib/summary";
export default function CommandMenu({rows,refresh}:{rows:RecordItem[];refresh:()=>Promise<void>}){
 const ref=useRef<HTMLDialogElement>(null),[q,setQ]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{function key(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();if(ref.current?.open)ref.current.close();else ref.current?.showModal()}}window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[]);
 async function add(){let title=q.trim().replace(/^add (a )?task\s+/i,"");const day=new Date();if(/\btomorrow\b/i.test(title))day.setDate(day.getDate()+1);title=title.replace(/\b(today|tomorrow)\b/ig,"").trim();if(!title)return;setBusy(true);setError("");try{await api("entries","POST",{kind:"task",title,day:localDate(day),status:"pending",details:{}});await refresh();setQ("");ref.current?.close()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <><button onClick={()=>ref.current?.showModal()}>Search / quick add</button><dialog ref={ref}><form onSubmit={e=>{e.preventDefault();void add()}}><label>Search or add a task<input autoFocus value={q} maxLength={160} onChange={e=>setQ(e.target.value)} placeholder="Walk tomorrow"/></label>{q.trim()&&<button disabled={busy}>Add task</button>}</form>{error&&<p role="alert">{error}</p>}{modules.filter(m=>m.name.toLowerCase().includes(q.toLowerCase())).map(m=><Link key={m.kind} href={"/module/"+m.kind}>{m.name}</Link>)}{q&&rows.filter(r=>r.title.toLowerCase().includes(q.toLowerCase())&&modules.some(m=>m.kind===r.kind)).slice(0,8).map(r=><Link key={r.id} href={"/module/"+r.kind+"?entry="+r.id}>{r.title} · {r.day}</Link>)}<button onClick={()=>ref.current?.close()}>Close</button></dialog></>
}