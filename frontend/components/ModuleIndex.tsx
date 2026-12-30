"use client";
import PreviewStats from "./PreviewStats";
import Link from "next/link";
import {useState} from "react";
import {ArrowUpRight} from "lucide-react";
import {modules,belongs} from "@/lib/modules";
import type {RecordItem} from "@/lib/api";
export default function ModuleIndex({records}:{records:RecordItem[]}){
 const [open,setOpen]=useState("");
 return <section aria-label="Life modules" className="modules">{modules.map(m=>{
 const items=records.filter(r=>belongs(r.kind,m.kind)),active=open===m.kind;
 return <div key={m.kind} onPointerEnter={e=>{if(e.pointerType==="mouse" && matchMedia("(hover: hover)").matches)setOpen(m.kind)}} onPointerLeave={e=>{if(e.pointerType==="mouse" && matchMedia("(hover: hover)").matches)setOpen("")}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen("")}} onKeyDown={e=>{if(e.key==="Escape")setOpen("")}}>
 <div className="module-actions"><Link className="module-destination" href={"/module/"+m.kind}>{m.name}</Link><button className="module-preview-toggle" aria-label={"Preview "+m.name} aria-expanded={active} onClick={()=>setOpen(active?"":m.kind)}>{items.length} ?</button></div>
 {active&&<div className="preview"><strong>{m.name}</strong><PreviewStats kind={m.kind} rows={items}/>{items.length?items.slice(-3).reverse().map(i=><p key={i.id}>{i.title} · {i.day}</p>):<p>No entries yet.</p>}<Link href={"/module/"+m.kind}>Open {m.name.toLowerCase()} <ArrowUpRight size={14}/></Link></div>}</div>})}</section>
}