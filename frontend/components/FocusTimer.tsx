"use client";
import {useEffect,useState} from "react";
export default function FocusTimer(){
 const [until,setUntil]=useState(0),[now,setNow]=useState(0),[minutes,setMinutes]=useState(25),[finished,setFinished]=useState(false);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{const end=Number(sessionStorage.getItem("focus-end"));if(end>Date.now()){setUntil(end);setNow(Date.now())}});return()=>cancelAnimationFrame(frame)},[]);
 useEffect(()=>{if(!until)return;const t=setInterval(()=>{const n=Date.now();setNow(n);if(n>=until){setUntil(0);setFinished(true);sessionStorage.removeItem("focus-end")}},250);return()=>clearInterval(t)},[until]);
 const seconds=until?Math.max(0,Math.ceil((until-now)/1000)):minutes*60;
 return <section className="practice"><h2>Focus timer</h2><label>Session minutes<input type="number" min={1} max={180} disabled={!!until} value={minutes} onChange={e=>setMinutes(Math.min(180,Math.max(1,Number(e.target.value))))}/></label><p><strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong></p><button onClick={()=>{setFinished(false);if(until){setUntil(0);sessionStorage.removeItem("focus-end")}else{const n=Date.now(),end=n+minutes*60000;sessionStorage.setItem("focus-end",String(end));setNow(n);setUntil(end)}}}>{until?"Stop session":"Start focus"}</button><span role="status">{finished?"Session complete.":""}</span></section>
}