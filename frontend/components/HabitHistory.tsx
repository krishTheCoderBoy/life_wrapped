"use client";
import {useCallback,useEffect,useState} from "react";
import {api,RecordItem} from "@/lib/api";
import {localDate} from "@/lib/summary";
type Streak={current:number;longest:number;days:string[]};
export default function HabitHistory({rows}:{rows:RecordItem[]}){
 const [history,setHistory]=useState<Record<string,Streak>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const today=localDate(new Date());
 const refresh=useCallback(async()=>setHistory(await api<Record<string,Streak>>("habits/history?today="+today)),[today]);
 useEffect(()=>{let live=true;api<Record<string,Streak>>("habits/history?today="+today).then(result=>{if(live)setHistory(result)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[today,rows]);
 async function mark(id:string,day:string,completed:boolean){setBusy(true);setError("");try{await api("habits/"+id+"/days/"+day+"?completed="+completed,"PUT");await refresh()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <section><h2>Daily practice</h2>{error&&<p role="alert">{error}</p>}{rows.map(r=><div className="practice" key={r.id}><strong>{r.title}</strong><p>{history[r.id]?.current||0} day streak · longest {history[r.id]?.longest||0}</p><div className="heatmap">{Array.from({length:28},(_,i)=>{const d=new Date();d.setDate(d.getDate()-27+i);const day=localDate(d),done=history[r.id]?.days.includes(day)??false;return <button key={day} aria-label={r.title+" on "+day} title={day} aria-pressed={done} disabled={busy} onClick={()=>mark(r.id,day,!done)}>{d.getDate()}</button>})}</div></div>)}</section>
}