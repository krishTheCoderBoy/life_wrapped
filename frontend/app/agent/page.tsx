"use client";
import {streamPlan} from "@/lib/agentStream";
import VoiceInput from "@/components/VoiceInput";
import Link from "next/link";
import {useState,FormEvent} from "react";
import {QueryClient,QueryClientProvider,useQuery,useQueryClient} from "@tanstack/react-query";
import {create} from "zustand";
import {api,RecordItem} from "@/lib/api";
type Message={role:string;text:string;provider:string};
type Proposal={proposal_id:string|null;actions:(RecordItem & {target_id?:string;previous_day?:string})[];provider:string;reply:string};
type Controls={provider:string;setProvider:(v:string)=>void};
const useControls=create<Controls>(set=>({provider:"auto",setProvider:provider=>set({provider})}));
export default function Page(){const [client]=useState(()=>new QueryClient());return <QueryClientProvider client={client}><Agent/></QueryClientProvider>}
function Agent(){
 const client=useQueryClient(),{provider,setProvider}=useControls();
 const history=useQuery({queryKey:["agent","history"],queryFn:()=>api<Message[]>("agent/history"),retry:false});
 const preferences=useQuery({queryKey:["agent","memory"],queryFn:()=>api<RecordItem[]>("entries").then(rows=>rows.filter(r=>r.kind==="preference")),retry:false});
 const reviewQueue=useQuery({queryKey:["agent","pending"],queryFn:()=>api<Proposal[]>("agent/pending"),retry:false});
 const [edited,setPending]=useState<Proposal|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[prompt,setPrompt]=useState(""),[memory,setMemory]=useState(""),[journal,setJournal]=useState(false),[finance,setFinance]=useState(false);
 async function run(f:()=>Promise<void>){setError("");setBusy(true);try{await f()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const pending=edited || reviewQueue.data?.[0] || null;
 const [received,setReceived]=useState(0),[draft,setDraft]=useState("");
 function ask(e:FormEvent){e.preventDefault();void run(async()=>{setReceived(0);setDraft("");const response=await streamPlan<Proposal>({message:prompt,provider,share_journal:journal,share_finance:finance},(count,text)=>{setReceived(count);setDraft(text)});setDraft("");setPrompt("");setPending(response.proposal_id?response:null);await client.invalidateQueries({queryKey:["agent","history"]})})}
 function decide(accept:boolean){if(!pending)return;void run(async()=>{await api("agent/"+(accept?"apply/":"reject/")+pending.proposal_id,"POST",accept?pending.actions:undefined);await reviewQueue.refetch();setPending(null)})}
 return <main className="editor"><header><Link href="/">← Daily landscape</Link></header><h1>Life agent</h1><section aria-label="Conversation">{history.data?.map((m,i)=><article key={i}><div><small>{m.role==="user"?"You":m.provider}</small><p>{m.text}</p></div></article>)}</section>
 {history.error&&<p role="alert">{history.error.message}</p>}{error&&<p role="alert">{error}</p>}
 {busy&&received>0&&<section aria-label="Draft response"><small>Receiving response</small><p>{draft||"Preparing the structured plan?"}</p></section>}
 {reviewQueue.error&&<p role="alert">{reviewQueue.error.message}</p>}
 {pending&&<section className="entryform"><h2>Review changes</h2>{pending.actions.map((a,i)=><div key={i}><p>{a.target_id?"Reschedule from "+a.previous_day:"Create "+a.kind}</p><label>Proposed title<input value={a.title} maxLength={160} onChange={e=>setPending({...pending,actions:pending.actions.map((v,n)=>n===i?{...v,title:e.target.value}:v)})}/></label><label>Proposed date<input type="date" value={a.day} onChange={e=>setPending({...pending,actions:pending.actions.map((v,n)=>n===i?{...v,day:e.target.value}:v)})}/></label></div>)}<button disabled={busy} onClick={()=>decide(true)}>Approve and save</button> <button disabled={busy} onClick={()=>decide(false)}>Reject</button></section>}
 <form className="entryform" onSubmit={ask}><label>Provider<select value={provider} onChange={e=>setProvider(e.target.value)}>{["auto","groq","openrouter"].map(p=><option key={p}>{p}</option>)}</select></label><VoiceInput fill={setPrompt}/><label>Request<textarea value={prompt} required maxLength={2000} onChange={e=>setPrompt(e.target.value)} placeholder="Add task Review tomorrow’s priorities"/></label><label><input type="checkbox" checked={journal} onChange={e=>setJournal(e.target.checked)}/>Include journal for this request</label><label><input type="checkbox" checked={finance} onChange={e=>setFinance(e.target.checked)}/>Include finance for this request</label><button disabled={busy||!!pending||reviewQueue.isPending}>{busy?"Working…":"Send request"}</button></form>
 <section><h2>Approved memory</h2><p>Saved preferences may be included in future model requests.</p>{preferences.data?.map(r=><article key={r.id}>{r.title}<button disabled={busy} onClick={()=>run(async()=>{await api("entries/"+r.id,"DELETE");await preferences.refetch()})}>Forget</button></article>)}<form onSubmit={e=>{e.preventDefault();void run(async()=>{await api("entries","POST",{kind:"preference",title:memory});setMemory("");await preferences.refetch()})}}><label>Preference<input maxLength={160} required value={memory} onChange={e=>setMemory(e.target.value)}/></label><button disabled={busy}>Approve and remember</button></form></section></main>
}