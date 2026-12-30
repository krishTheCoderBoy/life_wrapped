"use client";
import {useEffect,useState,FormEvent} from "react";
import GoalRoadmap from "./GoalRoadmap";
import LearningDashboard,{trackTypes} from "./LearningDashboard";
import LinkedRecords from "./LinkedRecords";
import RestTimer from "./RestTimer";
import MuscleGroups from "./MuscleGroups";
import TrainingLog from "./TrainingLog";
import ActivityInsights from "./ActivityInsights";
import Checklist from "./Checklist";
import FinanceSummary from "./FinanceSummary";
import ResourceLink from "./ResourceLink";
import {financeKinds,moneyFields} from "@/lib/finance";
import FocusTimer from "./FocusTimer";
import CalendarView from "./CalendarView";
import HabitHistory from "./HabitHistory";
import Link from "next/link";
import {motion,LayoutGroup,MotionConfig} from "framer-motion";
import {ArrowLeft,Check,Plus} from "lucide-react";
import {api,RecordItem} from "@/lib/api";
import {ModuleSpec,belongs} from "@/lib/modules";
const numeric=["Duration","Amount","Weight","Sets","Reps","Distance","Progress","Budget","Target"];
function localDay(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
export default function ModuleEditor({module:m}:{module:ModuleSpec}){
 const [scheduleRows,setScheduleRows]=useState<RecordItem[]>([]);
 const [rows,setRows]=useState<RecordItem[]>([]),[edit,setEdit]=useState<Partial<RecordItem>|null>(null),[undo,setUndo]=useState<RecordItem|null>(null),[query,setQuery]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const recordKind=edit?.kind||m.kind;
 const fields=m.kind==="expense"?moneyFields[recordKind]:m.fields;
 async function load(){const all=await api<RecordItem[]>("entries");setScheduleRows(all);setRows(all.filter(r=>belongs(r.kind,m.kind)))}
 useEffect(()=>{let live=true;api<RecordItem[]>("entries").then(all=>{if(live){setScheduleRows(all);const filtered=all.filter(r=>belongs(r.kind,m.kind));setRows(filtered);const id=new URLSearchParams(location.search).get("entry");if(id)setEdit(filtered.find(r=>r.id===id)||null)}}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoaded(true)});return()=>{live=false}},[m.kind]);
 async function change(operation:()=>Promise<unknown>){if(busy)return;setBusy(true);setError("");try{await operation();await load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget);const details={...edit?.details};for(const kind of ["goal","task","habit"]){const key="link_"+kind;if(data.has(key)){if(data.get(key))details[key]=String(data.get(key));else delete details[key]}}if(!edit?.id&&["task","event"].includes(m.kind)){details.repeat=data.get("repeat");details.occurrences=Number(data.get("occurrences"))}fields.forEach(f=>{const v=data.get(f);if(v)details[f.toLowerCase()]=numeric.includes(f)?Number(v):v.toString();else delete details[f.toLowerCase()]});void change(async()=>{await api("entries"+(edit?.id?"/"+edit.id:""),edit?.id?"PUT":"POST",{kind:recordKind,title:data.get("title"),day:data.get("day"),status:data.get("status"),details});setEdit(null);setUndo(null)})}
 function move(id:string,target:string){if(id===target)return;const ordered=rows.slice().sort((a,b)=>Number(a.details.rank??999999)-Number(b.details.rank??999999)||a.day.localeCompare(b.day)).map(r=>r.id);if(!ordered.includes(id)||!ordered.includes(target))return;ordered.splice(ordered.indexOf(id),1);ordered.splice(ordered.indexOf(target),0,id);void change(()=>api("tasks/order","PUT",{ids:ordered}))}
 function toggle(r:RecordItem){void change(async()=>{await api("entries/"+r.id,"PUT",{...r,status:r.status==="completed"?"pending":"completed"});setUndo(r)})}
 const [filter,setFilter]=useState("all"),[sort,setSort]=useState("manual");
 const visible=rows.filter(r=>filter==="all"||(filter==="overdue"?r.day<localDay()&&r.status!=="completed":r.status===filter)).filter(r=>r.title.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==="title"?a.title.localeCompare(b.title):sort==="manual"&&m.kind==="task"?Number(a.details.rank??999999)-Number(b.details.rank??999999)||a.day.localeCompare(b.day):a.day.localeCompare(b.day));
 return <MotionConfig reducedMotion="user"><main className="editor"><header><Link href="/"><ArrowLeft size={16}/> Daily landscape</Link><span>Life Wrapped 2027</span></header><h1>{m.name}</h1><div className="toolbar"><input aria-label="Search entries" placeholder={"Search "+m.name.toLowerCase()} value={query} onChange={e=>setQuery(e.target.value)}/><button onClick={()=>setEdit({day:localDay(),status:"pending"})}><Plus size={16}/> Add entry</button></div>
 {m.kind==="task"&&<div className="toolbar"><label>Filter<select value={filter} onChange={e=>setFilter(e.target.value)}>{["all","pending","in_progress","completed","overdue"].map(x=><option key={x}>{x}</option>)}</select></label><label>Sort<select value={sort} onChange={e=>setSort(e.target.value)}>{["manual","date","title"].map(x=><option key={x}>{x}</option>)}</select></label></div>}
 {error&&<p role="alert">{error}</p>}{!loaded&&<p>Loading entries…</p>}
 {edit&&<form className="entryform" onSubmit={save} key={edit.id||"new"}><h2>{edit.id?"Edit entry":"New entry"}</h2>{m.kind==="expense"&&<label>Record type<select value={recordKind} onChange={e=>setEdit({...edit,kind:e.target.value})}>{financeKinds.map(kind=><option key={kind}>{kind}</option>)}</select></label>}<label>Title<input autoFocus required maxLength={160} name="title" defaultValue={edit.title}/></label><label>Date<input required type="date" name="day" defaultValue={edit.day}/></label><label>Status<select name="status" defaultValue={edit.status}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select></label>{!edit.id&&["task","event"].includes(m.kind)&&<><label>Repeat<select name="repeat"><option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><label>Occurrences including first date<input name="occurrences" type="number" defaultValue={1} min={1} max={366}/></label></>}{["task","book","workout","sport","goal"].includes(m.kind)&&<LinkedRecords rows={scheduleRows} record={{...edit,kind:recordKind}}/>}{fields.map(f=><label key={f}>{f}<input list={f==="Type"?"learning-types":undefined} name={f} defaultValue={String(edit.details?.[f.toLowerCase()]??"")} type={numeric.includes(f)?"number":["Time","Reminder"].includes(f)?"time":"text"} min={0} step="any" max={f==="Progress"?100:undefined}/></label>)}<datalist id="learning-types">{trackTypes.map(t=><option key={t}>{t}</option>)}</datalist><button disabled={busy}>Save entry</button> <button type="button" onClick={()=>setEdit(null)}>Cancel</button></form>}
 {undo&&<p role="status">Status updated. <button disabled={busy} onClick={()=>change(async()=>{await api("entries/"+undo.id,"PUT",undo);setUndo(null)})}>Undo</button></p>}
 {m.kind==="goal"&&<GoalRoadmap rows={rows} all={scheduleRows}/>}
 {m.kind==="book"&&<LearningDashboard rows={rows} create={type=>setEdit({day:localDay(),status:"pending",details:{type}})}/>}
 {m.kind==="workout"&&<><RestTimer/><MuscleGroups rows={rows}/><TrainingLog rows={rows} reload={load}/></>}
 {m.kind==="habit"&&<HabitHistory rows={rows}/>}
 {m.kind==="event"&&<CalendarView rows={scheduleRows.filter(r=>["event","workout","sport","bill","trip","person"].includes(r.kind)||r.details.time!==undefined)} reload={load} add={day=>setEdit({day,status:"pending"})}/>}
 {m.kind==="event"&&<FocusTimer/>}
 {m.kind==="expense"&&<FinanceSummary rows={rows}/>}<ActivityInsights kind={m.kind} rows={m.kind==="expense"?rows.filter(r=>r.kind==="expense"):rows}/>
 <LayoutGroup>{[false,true].map(done=><section key={String(done)}><h2>{done?"Completed":"Active"}</h2>{loaded&&!visible.some(r=>(r.status==="completed")===done)&&<p>No matching entries.</p>}{visible.filter(r=>(r.status==="completed")===done).map(r=><motion.article draggable={m.kind==="task"&&sort==="manual"} onDragStartCapture={e=>{if("dataTransfer" in e)e.dataTransfer.setData("text/plain",r.id)}} onDragOver={e=>{if(m.kind==="task")e.preventDefault()}} onDrop={e=>{if(m.kind==="task"){e.preventDefault();move(e.dataTransfer.getData("text/plain"),r.id)}}} layout layoutId={r.id} key={r.id} className={done?"checked":""}><button aria-label={(done?"Restore ":"Complete ")+r.title} disabled={busy} onClick={()=>toggle(r)}>{done?<Check size={16}/>:"○"}</button><div><strong className={done?"done":""}>{r.title}</strong><p>{r.day}{!done&&r.day<localDay()?" · Overdue":""}</p>{m.kind==="book"&&<ResourceLink value={r.details.resource}/>} {m.kind==="expense"&&<p>{r.kind} ? {String(r.details.currency||"INR")} {String(r.details.amount??"")}</p>}{["task","goal","trip","person"].includes(m.kind)&&<Checklist row={r} reload={load}/>}</div><button onClick={()=>setEdit(r)}>Edit</button><button disabled={busy} onClick={()=>{if(confirm("Delete "+r.title+"?"))void change(async()=>{await api("entries/"+r.id,"DELETE");setUndo(null);setEdit(null)})}}>Delete</button></motion.article>)}</section>)}</LayoutGroup></main></MotionConfig>
}