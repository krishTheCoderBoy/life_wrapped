"use client";
import {useState,FormEvent} from "react";
import {api,RecordItem} from "@/lib/api";
type SetEntry={exercise:string;weight:number;reps:number};
function sets(row:RecordItem):SetEntry[]{return Array.isArray(row.details.training)?row.details.training.filter(x=>typeof x?.exercise==="string"&&Number.isFinite(x.weight)&&Number.isInteger(x.reps)):[]}
export default function TrainingLog({rows,reload}:{rows:RecordItem[];reload:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const best=new Map<string,number>();for(const r of rows)for(const s of sets(r))best.set(s.exercise,Math.max(best.get(s.exercise)||0,s.weight));
 async function record(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,data=new FormData(form),r=rows.find(x=>x.id===data.get("session"));if(!r)return;
 const entry={exercise:String(data.get("exercise")).trim(),reps:Number(data.get("reps")),weight:Number(data.get("weight"))};if(!entry.exercise)return;
 setBusy(true);try{await api("entries/"+r.id,"PUT",{...r,details:{...r.details,training:[...sets(r),entry]}});await reload();setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!rows.length)return null;
 return <section><h2>Exercise log</h2><form onSubmit={record} className="entryform"><label>Workout session<select name="session">{rows.map(r=><option value={r.id} key={r.id}>{r.title} · {r.day}</option>)}</select></label><label>Exercise<input list="exercises" name="exercise" required maxLength={80}/></label><datalist id="exercises">{Array.from(new Set(["Squat","Deadlift","Bench press","Row","Overhead press","Pull-up",...best.keys()])).map(v=><option key={v}>{v}</option>)}</datalist><label>Repetitions<input type="number" min={1} max={1000} required name="reps"/></label><label>Load (kg)<input type="number" name="weight" required min={0} max={2000} step=".05"/></label><button disabled={busy}>Log set</button></form>{error&&<p role="alert">{error}</p>}{best.size>0&&<><h2>Personal records</h2>{Array.from(best,([exercise,weight])=><p key={exercise}>{exercise} · {weight} kg</p>)}</>}{rows.filter(r=>sets(r).length).map(r=><details key={r.id}><summary>{r.title} · {sets(r).length} sets</summary>{sets(r).map((s,i)=><p key={i}>{s.exercise} · {s.reps} × {s.weight} kg</p>)}</details>)}</section>
}