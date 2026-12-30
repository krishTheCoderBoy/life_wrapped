"use client";
import {useState} from "react";
import {api,RecordItem} from "@/lib/api";
export default function QuickNotes({rows,refresh}:{rows:RecordItem[];refresh:()=>Promise<void>}){
 const [note,setNote]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function act(fn:()=>Promise<unknown>){setBusy(true);try{await fn();await refresh();setNote("");setError("")}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <details className="notes"><summary>Quick notes</summary><form onSubmit={e=>{e.preventDefault();if(note.trim())void act(()=>api("entries","POST",{kind:"note",title:note.trim().slice(0,100),details:{notes:note.trim()}}))}}><label>Note<textarea required maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy}>Save note</button></form>{rows.filter(r=>r.kind==="note").map(r=><article key={r.id}><p>{String(r.details.notes||r.title)}</p><button disabled={busy} onClick={()=>act(()=>api("entries/"+r.id,"DELETE"))}>Delete note</button></article>)}{error&&<p role="alert">{error}</p>}</details>
}