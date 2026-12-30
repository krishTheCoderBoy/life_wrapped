"use client";
import {useEffect,useState,FormEvent} from "react";
import {Sun,ArrowUpRight,Play,Pause,Leaf} from "lucide-react";
import WaterTracker from "@/components/WaterTracker";
import QuickNotes from "@/components/QuickNotes";
import Onboarding from "@/components/Onboarding";
import PhaseAgenda from "@/components/PhaseAgenda";
import CommandMenu from "@/components/CommandMenu";
import ModuleIndex from "@/components/ModuleIndex";
import LandscapeMotion from "@/components/LandscapeMotion";
import Landscape from "@/components/Landscape";
import {api,RecordItem} from "@/lib/api";
const phases=["Morning","Noon","Evening","Night"];
const hours=[8,13,18,22];
export default function Home(){
 const [setup,setSetup]=useState(false);
 const [now,setNow]=useState<Date|null>(null),[phase,setPhase]=useState(-1),[playing,setPlaying]=useState(false);
 const [name,setName]=useState(""),[records,setRecords]=useState<RecordItem[]>([]),[register,setRegister]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 async function refresh(){const user=await api<{name:string}>("me");const items=await api<RecordItem[]>("entries");setName(user.name);setRecords(items);window.dispatchEvent(new Event("planner-account"))}
 useEffect(()=>{Promise.resolve().then(refresh).catch(e=>{if(!/sign in|expired/i.test(e.message))setError(e.message)}).finally(()=>setLoading(false));const tick=()=>setNow(new Date());const first=requestAnimationFrame(tick);const timer=setInterval(tick,1000);return()=>{cancelAnimationFrame(first);clearInterval(timer)}},[]);
 useEffect(()=>{if(!playing)return;const timer=setInterval(()=>setPhase(p=>(p+1)%4),3500);return()=>clearInterval(timer)},[playing]);
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));setBusy(true);setError("");try{await api(register?"signup":"login","POST",data);await refresh();if(register)setSetup(true)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const hour=phase<0?(now?.getHours()??8):hours[phase],period=hour<6||hour>=20?3:hour<11?0:hour<16?1:2;
 const tasks=records.filter(r=>r.kind==="task"),pending=tasks.filter(r=>r.status!=="completed").sort((a,b)=>a.day.localeCompare(b.day));
 return <main><header><span className="wordmark"><Leaf size={23}/> Life Wrapped <small>2027</small></span>{name&&<a href="/module/event">Open planner <ArrowUpRight size={16}/></a>}</header>
 <section className="hero"><LandscapeMotion><Landscape hour={hour}/></LandscapeMotion><div className="heading"><p>{now?.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</p><h1>{name?["Good morning","Good afternoon","Good evening","Good night"][period]+", "+name:"Your daily landscape"}</h1></div>
 <div className="controls">{["Live",...phases].map((p,i)=><button key={p} aria-pressed={phase===i-1} onClick={()=>{setPlaying(false);setPhase(i-1)}}>{p}</button>)}<button aria-label={playing?"Pause day preview":"Play day preview"} onClick={()=>{setPlaying(!playing);if(!playing)setPhase(0)}}>{playing?<Pause size={14}/>:<Play size={14}/>}</button></div></section>
 <div className="clock"><Sun size={16}/><time>{now?.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})}</time><progress aria-label="Day progress" max={1440} value={(now?.getHours()??0)*60+(now?.getMinutes()??0)}/></div>
 {setup&&<Onboarding finish={()=>setSetup(false)}/>} {error&&<p role="alert">{error}</p>}{loading?<p>Opening your planner…</p>:name?<section className="folio"><div><small>DAILY PRIORITIES</small><h2>On the horizon</h2>{pending.slice(0,3).map(t=><article key={t.id}><span>{t.title}</span><time>{t.day}</time></article>)}{!pending.length&&<p>Your task list is clear.</p>}<a href="/module/event">Manage your day <ArrowUpRight size={16}/></a></div><aside><small>TASK PROGRESS</small><h2>{tasks.length-pending.length} / {tasks.length}</h2><p>Tasks completed</p></aside></section>:<section className="auth"><div><small>YOUR PERSONAL PLANNER</small><h2>{register?"Begin your journal":"Welcome back"}</h2></div><form onSubmit={login}>{register&&<label>Name<input required name="name" autoComplete="name" maxLength={80}/></label>}<label>Email<input required type="email" name="email" autoComplete="email"/></label><label>Password<input required minLength={8} type="password" name="password" autoComplete={register?"new-password":"current-password"}/></label><button disabled={busy}>{register?"Create account":"Sign in"}</button><button type="button" className="link" onClick={()=>setRegister(!register)}>{register?"Sign in instead":"Create an account"}</button>{!register&&<a href="/access">Forgot password?</a>}</form></section>}{name&&<><WaterTracker rows={records} refresh={refresh}/><PhaseAgenda rows={records} phase={period}/><ModuleIndex records={records}/><nav className="toolbar"><CommandMenu rows={records} refresh={refresh}/><a href="/agent">Life agent</a><a href="/wrapped">Life Wrapped</a><a href="/account">Account &amp; notifications</a></nav><QuickNotes rows={records} refresh={refresh}/></>}</main>
}