"use client";
import {useRef,useState} from "react";
import {RecordItem,api} from "@/lib/api";
const hourHeight=46;
function startOf(r:RecordItem){
 const [h,m]=String(r.details.time||"09:00").split(":").map(Number);return Number.isFinite(h+m)?h*60+m:540
}
function format(n:number){return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")}
export default function TimeBlocks({rows,reload}:{rows:RecordItem[];reload:()=>Promise<void>}){
 const [draft,setDraft]=useState<{id:string;start:number;duration:number}|null>(null),[error,setError]=useState("");
 const origin=useRef<{r:RecordItem;y:number;resize:boolean}|null>(null);
 const first=Math.min(7,...rows.map(r=>Math.floor(startOf(r)/60))),last=Math.min(24,Math.max(21,...rows.map(r=>Math.ceil((startOf(r)+Number(r.details.duration||30))/60))));
 function update(y:number){const drag=origin.current;if(!drag)return null;const delta=15*Math.round((y-drag.y)*60/hourHeight/15),duration=Math.min(1440,Math.max(15,Number(drag.r.details.duration)||30)),start=startOf(drag.r);
 return {id:drag.r.id,start:drag.resize?start:Math.max(0,Math.min(1440-duration,start+delta)),duration:drag.resize?Math.min(1440-start,Math.max(15,duration+delta)):duration}}
 async function finish(y:number){const v=update(y),r=origin.current?.r;origin.current=null;setDraft(null);if(!v||!r)return;try{await api("entries/"+r.id,"PUT",{...r,details:{...r.details,time:format(v.start),duration:v.duration}});await reload();setError("")}catch(e){setError((e as Error).message)}}
 return <section><h2>Time blocks</h2>{error&&<p role="alert">{error}</p>}<div className="timegrid" style={{height:(last-first)*hourHeight}}>{Array.from({length:last-first},(_,i)=><div className="hour" key={i} style={{top:i*hourHeight}}>{format((i+first)*60)}</div>)}{rows.map((r,i)=>{const start=draft?.id===r.id?draft.start:startOf(r),duration=draft?.id===r.id?draft.duration:Number(r.details.duration)||30;
 const overlap=rows.filter(other=>startOf(other)<startOf(r)+(Number(r.details.duration)||30)&&startOf(other)+(Number(other.details.duration)||30)>startOf(r));
 return <div key={r.id} className="block" style={{top:(start/60-first)*hourHeight,height:Math.max(20,duration/60*hourHeight),left:`calc(50px + (100% - 56px) * ${Math.max(0,overlap.findIndex(x=>x.id===r.id))/overlap.length})`,width:`calc((100% - 56px) / ${overlap.length})`,background:["#486e68","#705d78","#806637"][i%3]}} onPointerDown={e=>{origin.current={r,y:e.clientY,resize:(e.target as HTMLElement).dataset.resize==="true"};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(origin.current?.r.id===r.id)setDraft(update(e.clientY))}} onPointerUp={e=>finish(e.clientY)} onPointerCancel={()=>{origin.current=null;setDraft(null)}}><span>{format(start)} · {r.title}</span><div className="grip" data-resize="true" title="Drag to resize"/></div>})}</div></section>
}