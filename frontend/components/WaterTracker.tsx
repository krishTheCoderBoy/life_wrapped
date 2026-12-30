"use client";
import {useState} from "react";
import {api,RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
export default function WaterTracker({rows,refresh}:{rows:RecordItem[];refresh:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");const day=localDate(new Date());
 const ml=rows.filter(r=>r.kind==="wellness"&&r.day===day&&r.details.metric==="hydration").reduce((n,r)=>n+Number(r.details.amount||0),0);
 async function log(){setBusy(true);try{await api("entries","POST",{kind:"wellness",day,title:"Glass of water",status:"completed",details:{metric:"hydration",amount:250,unit:"ml"}});await refresh();setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <section className="water-card"><div className="glass" aria-hidden="true"><i style={{height:Math.min(100,ml/20)+"%"}}/></div><div><h2>Water today</h2><p>{ml.toLocaleString()} ml logged</p><button disabled={busy} onClick={log}>Add a glass ? 250 ml</button>{error&&<p role="alert">{error}</p>}</div></section>
}