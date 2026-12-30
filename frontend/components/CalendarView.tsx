"use client";
import ConflictList from "./ConflictList";
import TimeBlocks from "./TimeBlocks";
import {useState} from "react";
import {api,RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
const modes=["day","week","month","year"] as const;
export default function CalendarView({rows,reload,add}:{rows:RecordItem[];reload:()=>Promise<void>;add:(day:string)=>void}){
 const [mode,setMode]=useState<typeof modes[number]>("month"),[anchor,setAnchor]=useState(new Date()),[error,setError]=useState("");
 const start=new Date(anchor.getFullYear(),anchor.getMonth(),mode==="day"||mode==="week"?anchor.getDate():1);
 if(mode==="week")start.setDate(start.getDate()-(start.getDay()+6)%7);
 const length=mode==="year"?12:mode==="month"?new Date(start.getFullYear(),start.getMonth()+1,0).getDate():mode==="week"?7:1;
 function shift(n:number){const d=new Date(start);if(mode==="year")d.setFullYear(d.getFullYear()+n);else if(mode==="month")d.setMonth(d.getMonth()+n);else d.setDate(d.getDate()+n*length);setAnchor(d)}
 async function drop(id:string,day:string){const r=rows.find(x=>x.id===id);if(!r)return;try{await api("entries/"+id,"PUT",{...r,day});await reload();setError("")}catch(e){setError((e as Error).message)}}
 return <section><div className="toolbar">{modes.map(m=><button key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m}</button>)}</div><header><button aria-label="Previous period" onClick={()=>shift(-1)}>←</button><strong>{mode==="year"?start.getFullYear():start.toLocaleDateString(undefined,{month:"long",year:"numeric",day:mode==="day"||mode==="week"?"numeric":undefined})}</strong><button aria-label="Next period" onClick={()=>shift(1)}>→</button></header>{error&&<p role="alert">{error}</p>}<div className={"calendar "+mode}>{Array.from({length},(_,i)=>{const d=new Date(start);if(mode==="year")d.setMonth(i);else d.setDate(d.getDate()+i);const day=localDate(d),items=rows.filter(r=>mode==="year"?r.day.startsWith(day.slice(0,7)):r.day===day).sort((a,b)=>String(a.details.time||"").localeCompare(String(b.details.time||"")));return <div key={day} style={mode==="month"&&i===0?{gridColumnStart:(d.getDay()+6)%7+1}:undefined} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(mode!=="year")void drop(e.dataTransfer.getData("text/plain"),day)}}><button onClick={()=>{if(mode==="year"){setAnchor(d);setMode("month")}else add(day)}}>{mode==="year"?d.toLocaleDateString(undefined,{month:"short"}):d.getDate()}</button>{mode==="year"?<p>{items.length} scheduled</p>:items.map(r=><p key={r.id} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",r.id)}>{String(r.details.time||"")} {r.title}</p>)}</div>})}</div><ConflictList rows={rows.filter(r=>r.day>=localDate(start))}/>{mode==="day"&&<TimeBlocks rows={rows.filter(r=>r.day===localDate(start))} reload={reload}/>}</section>
}