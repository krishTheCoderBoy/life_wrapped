"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect,useState} from "react";
import {api} from "@/lib/api";
export default function PlannerDock(){
 const path=usePathname(),[signed,setSigned]=useState(false),[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;let seen=new Set<string>();async function poll(){try{const me=await api<{email:string}>("me");if(!active)return;setSigned(true);try{const key="notices:"+me.email;
 seen=new Set(JSON.parse(sessionStorage.getItem(key)||"[]"));const rows=await api<{body:string;created:number;kind:string}[]>("notifications");if(!active)return;
 const fresh=rows.filter(r=>Date.now()/1000-r.created<3600&&!seen.has(JSON.stringify(r)));if(fresh.length){const item=fresh[fresh.length-1];seen.add(JSON.stringify(item));sessionStorage.setItem(key,JSON.stringify([...seen].slice(-150)));setNotice(item.body)}
 }catch{/* Inbox access is optional for navigation. */}}catch{if(active)setSigned(false)}}void poll();window.addEventListener("planner-account",poll);const interval=setInterval(poll,60000);return()=>{active=false;window.removeEventListener("planner-account",poll);clearInterval(interval)}},[path]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(""),10000);return()=>clearTimeout(t)},[notice]);
 if(!signed)return null;return <><nav className="planner-dock" aria-label="Planner">{[["Today","/"],["Calendar","/module/event"],["Tasks","/module/task"],["Gym","/module/workout"],["Agent","/agent"]].map(([label,url])=><Link key={url} aria-current={path===url?"page":undefined} href={url}>{label}</Link>)}</nav>{notice&&<aside className="small-notice" role="status">{notice} <button onClick={()=>setNotice("")} aria-label="Dismiss notification">?</button></aside>}</>
}